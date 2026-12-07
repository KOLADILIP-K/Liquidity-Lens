"""
Authentication, Resend transactional email, and Registered Users DB router.
Mirrors the Vercel /api/auth/* endpoints for local FastAPI + MongoDB usage.
"""

import asyncio
import base64
import hashlib
import hmac
import json
import logging
import os
import re
import secrets
import smtplib
import ssl
import time
import uuid
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from typing import Optional

import bcrypt
import httpx
from fastapi import APIRouter, Header, HTTPException, Query
from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["auth"])

_db = None
_indexes_ready = False

EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")
DEFAULT_DEV_SECRET = "liquiditylens-dev-insecure-change-in-env"
DEFAULT_RESEND_FROM = "LiquidityLens <onboarding@resend.dev>"
DEFAULT_SMTP_USER = "slhuntt@gmail.com"


def _get_smtp_user() -> str:
    return (os.environ.get("GMAIL_USER") or os.environ.get("SMTP_USER") or DEFAULT_SMTP_USER).strip()


def _get_smtp_password() -> str:
    raw = os.environ.get("GMAIL_APP_PASSWORD") or os.environ.get("SMTP_PASSWORD") or ""
    return raw.replace(" ", "").strip()


def _is_email_configured() -> bool:
    return bool(_get_smtp_password() or os.environ.get("RESEND_API_KEY"))


def init_auth_db(db):
    global _db, _indexes_ready
    _db = db
    _indexes_ready = False


async def _ensure_indexes():
    global _indexes_ready
    if _db is None or _indexes_ready:
        return
    try:
        await _db.users.create_index("email", unique=True)
        await _db.email_otps.create_index([("email", 1), ("purpose", 1)])
        _indexes_ready = True
    except Exception as exc:
        logger.warning("Index setup warning: %s", exc)


def _get_jwt_secret() -> str:
    return os.environ.get("AUTH_JWT_SECRET") or os.environ.get("JWT_SECRET") or DEFAULT_DEV_SECRET


def _b64_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64_decode(value: str) -> bytes:
    pad = "=" * ((4 - len(value) % 4) % 4)
    return base64.urlsafe_b64decode(value + pad)


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, stored_hash: str) -> bool:
    if not stored_hash:
        return False
    try:
        return bcrypt.checkpw(password.encode("utf-8"), stored_hash.encode("utf-8"))
    except Exception:
        return False


def sign_token(payload: dict, ttl_seconds: int = 7 * 24 * 3600) -> str:
    now = int(time.time())
    header = _b64_encode(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    body_obj = {**payload, "iat": now, "exp": now + ttl_seconds}
    body = _b64_encode(json.dumps(body_obj, separators=(",", ":")).encode())
    signing_input = f"{header}.{body}".encode("ascii")
    sig = hmac.new(_get_jwt_secret().encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header}.{body}.{_b64_encode(sig)}"


def verify_token(token: Optional[str]) -> Optional[dict]:
    if not token or not isinstance(token, str):
        return None
    parts = token.split(".")
    if len(parts) != 3:
        return None
    header, body, sig = parts
    expected = hmac.new(
        _get_jwt_secret().encode("utf-8"), f"{header}.{body}".encode("ascii"), hashlib.sha256
    ).digest()
    try:
        actual = _b64_decode(sig)
    except Exception:
        return None
    if not hmac.compare_digest(expected, actual):
        return None
    try:
        claims = json.loads(_b64_decode(body).decode("utf-8"))
        if claims.get("exp") and int(claims["exp"]) < int(time.time()):
            return None
        return claims
    except Exception:
        return None


def generate_otp_code() -> str:
    return f"{secrets.randbelow(900000) + 100000}"


def hash_otp(email: str, purpose: str, code: str) -> str:
    raw = f"{email.strip().lower()}:{purpose}:{code.strip()}:{_get_jwt_secret()}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def normalize_user(doc: Optional[dict]) -> Optional[dict]:
    if not doc:
        return None
    return {
        "id": doc.get("id"),
        "name": doc.get("name"),
        "email": doc.get("email"),
        "role": doc.get("role", "user"),
        "emailVerified": bool(doc.get("emailVerified", False)),
        "loginCount": int(doc.get("loginCount", 0)),
        "createdAt": doc.get("createdAt"),
        "lastLoginAt": doc.get("lastLoginAt"),
    }


def _send_smtp_sync(to: str, subject: str, html: str, text: str) -> dict:
    smtp_user = _get_smtp_user()
    smtp_pass = _get_smtp_password()
    smtp_host = os.environ.get("SMTP_HOST", "smtp.gmail.com").strip()
    smtp_port = int(os.environ.get("SMTP_PORT", "465"))
    sender_header = os.environ.get("SMTP_FROM") or f"LiquidityLens <{smtp_user}>"

    if not smtp_pass:
        return {"sent": False, "configured": False, "error": "GMAIL_APP_PASSWORD is not configured."}

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = sender_header
    msg["To"] = to
    msg.set_content(text)
    msg.add_alternative(html, subtype="html")

    try:
        context = ssl.create_default_context()
        if smtp_port == 465:
            with smtplib.SMTP_SSL(smtp_host, smtp_port, timeout=15, context=context) as server:
                server.login(smtp_user, smtp_pass)
                server.send_message(msg)
        else:
            with smtplib.SMTP(smtp_host, smtp_port, timeout=15) as server:
                server.starttls(context=context)
                server.login(smtp_user, smtp_pass)
                server.send_message(msg)
        return {"sent": True, "configured": True, "provider": "gmail-smtp", "from": sender_header, "to": to}
    except Exception as exc:
        logger.error("SMTP send failed: %s", exc)
        return {"sent": False, "configured": True, "provider": "gmail-smtp", "error": str(exc)}


async def send_smtp_email(to: str, subject: str, html: str, text: str) -> dict:
    return await asyncio.to_thread(_send_smtp_sync, to, subject, html, text)


async def send_resend_email(to: str, subject: str, html: str, text: str) -> dict:
    api_key = os.environ.get("RESEND_API_KEY")
    sender = os.environ.get("RESEND_FROM", DEFAULT_RESEND_FROM)
    if not api_key:
        return {
            "sent": False,
            "configured": False,
            "error": "RESEND_API_KEY is not configured.",
        }
    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json={"from": sender, "to": [to], "subject": subject, "html": html, "text": text},
            )
            data = resp.json() if resp.content else {}
            if resp.status_code >= 400:
                return {
                    "sent": False,
                    "configured": True,
                    "provider": "resend",
                    "status": resp.status_code,
                    "error": data.get("message") or data.get("error") or f"Resend HTTP {resp.status_code}",
                }
            return {"sent": True, "configured": True, "provider": "resend", "id": data.get("id"), "from": sender, "to": to}
    except Exception as exc:
        return {"sent": False, "configured": True, "provider": "resend", "error": str(exc)}


async def send_otp_email_via_smtp(to: str, name: str, code: str, purpose: str = "signup") -> dict:
    """Send 6-digit OTP via Gmail SMTP (slhuntt@gmail.com) for signup/login verification, with Resend fallback if SMTP is not set."""
    is_login = purpose == "login"
    subject = f"Your LiquidityLens Sign-In Code: {code}" if is_login else f"Verify your LiquidityLens account ({code})"
    html = (
        f"<div style='background:#06080C;color:#e2e8f0;padding:28px;font-family:sans-serif;border-radius:12px'>"
        f"<div style='font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#f59e0b;font-weight:700'>LiquidityLens Security</div>"
        f"<h2 style='color:#ffffff;margin:8px 0'>{'Sign in to LiquidityLens' if is_login else 'Verify your email'}</h2>"
        f"<p style='color:#cbd5e1'>Hello {name or 'Trader'}, your 6-digit verification code is:</p>"
        f"<div style='font-size:30px;font-family:monospace;letter-spacing:8px;color:#fbbf24;font-weight:700;padding:16px 20px;background:#0B1018;border:1px solid rgba(245,158,11,0.35);border-radius:10px;display:inline-block'>{code}</div>"
        f"<p style='color:#94a3b8;font-size:12px;margin-top:16px'>This code expires in 15 minutes.</p></div>"
    )
    text = f"Hello {name or 'Trader'}, your LiquidityLens verification code is {code}. Expires in 15 minutes."
    if _get_smtp_password():
        return await send_smtp_email(to, subject, html, text)
    if os.environ.get("RESEND_API_KEY"):
        return await send_resend_email(to, subject, html, text)
    return {"sent": False, "configured": False, "error": "GMAIL_APP_PASSWORD is not configured for OTP delivery."}


async def send_login_welcome_email(to: str, name: str, login_count: int = 1) -> dict:
    """Send a warm thank-you & features-to-explore email after login using Resend (with SMTP fallback if configured)."""
    display_name = (name or "Trader").strip()
    subject = f"Thanks for logging in to LiquidityLens, {display_name}!"
    greeting = (
        "Thank you for logging in to LiquidityLens — we're thrilled to have you here!"
        if login_count <= 1
        else f"Welcome back to LiquidityLens — thank you for logging in (session #{login_count})!"
    )
    html = (
        "<div style='margin:0;padding:28px 16px;background:#06080C;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;color:#e2e8f0;'>"
        "<div style='max-width:560px;margin:0 auto;background:#0B1018;border:1px solid rgba(255,255,255,0.1);border-radius:16px;overflow:hidden;'>"
        "<div style='padding:24px 28px;border-bottom:1px solid rgba(255,255,255,0.08);'>"
        "<div style='font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#f59e0b;font-weight:700;'>LiquidityLens · Warm Welcome</div>"
        f"<h1 style='margin:8px 0 6px;font-size:22px;color:#ffffff;'>Thanks for logging in, {display_name}!</h1>"
        f"<p style='margin:0;font-size:14px;line-height:1.6;color:#cbd5e1;'>{greeting} Here is a quick tour of the tools waiting for you inside the terminal:</p>"
        "</div>"
        "<div style='padding:22px 28px;'>"
        "<div style='font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#34d399;font-weight:700;margin-bottom:12px;'>Features to Explore</div>"
        "<ul style='margin:0;padding-left:18px;font-size:13.5px;line-height:1.75;color:#cbd5e1;'>"
        "<li><strong style='color:#fbbf24;'>5-Year Multi-Market Charts:</strong> Inspect NIFTY 50, Gold (XAU/USD), Silver (XAG/USD), BTC/USD, and ETH/USD across 1m to 1D timeframes.</li>"
        "<li><strong style='color:#fbbf24;'>Liquidity Pools &amp; Sweep Detection:</strong> Spot Buy-Side (BSL) and Sell-Side (SSL) clusters, stop-hunt sweeps, and ICT Killzones.</li>"
        "<li><strong style='color:#fbbf24;'>Synchronized Oscillators &amp; Tools:</strong> Align RSI (14), Williams %R, MACD, EMAs/SMAs, VWAP, Bollinger Bands, BRC Bars, Bar Replay, and drawing tools.</li>"
        "<li><strong style='color:#fbbf24;'>AI Stop-Hunt Intelligence &amp; Fullscreen Dashboard:</strong> Review probability readouts and expand the entire dashboard edge-to-edge.</li>"
        "</ul>"
        "<div style='margin-top:22px;'>"
        "<a href='https://koladilip-k.github.io/Liquidity-Lens/#/liquidity-zones' style='display:inline-block;padding:11px 20px;background:#f59e0b;color:#06080C;font-weight:700;font-size:13px;text-decoration:none;border-radius:10px;'>Open Liquidity Zones Terminal &rarr;</a>"
        "</div>"
        "</div>"
        "<div style='padding:14px 28px;border-top:1px solid rgba(255,255,255,0.06);font-size:11px;color:#64748b;'>"
        "LiquidityLens · Institutional Liquidity &amp; Quantitative Visualizer"
        "</div></div></div>"
    )
    text = (
        f"Thanks for logging in, {display_name}!\n\n"
        f"{greeting}\n\n"
        "Features to explore in LiquidityLens:\n"
        "- 5-Year Multi-Market Charts (NIFTY 50, Gold XAU/USD, Silver XAG/USD, BTC/USD, ETH/USD across 1m-1D)\n"
        "- Liquidity Pools (BSL/SSL), Sweep Detection & ICT Killzones\n"
        "- Synchronized RSI (14), Williams %R, MACD, EMAs/SMAs, VWAP, Bollinger Bands, Bar Replay & Drawing Tools\n"
        "- AI Stop-Hunt Intelligence & Fullscreen Dashboard\n\n"
        "Launch Terminal: https://koladilip-k.github.io/Liquidity-Lens/#/liquidity-zones"
    )

    # Use Resend strictly after login; fall back to SMTP only if Resend is restricted or unset
    if os.environ.get("RESEND_API_KEY"):
        resend_res = await send_resend_email(to, subject, html, text)
        if resend_res.get("sent"):
            return resend_res
        if _get_smtp_password():
            smtp_res = await send_smtp_email(to, subject, html, text)
            if smtp_res.get("sent"):
                return smtp_res
        return resend_res
    if _get_smtp_password():
        return await send_smtp_email(to, subject, html, text)
    return {"sent": False, "configured": False, "error": "RESEND_API_KEY is not configured."}


class SignupRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str
    password: str = Field(..., min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: str
    password: Optional[str] = None
    mode: str = "password"


class VerifyOtpRequest(BaseModel):
    email: str
    code: str
    purpose: str = "signup"


class ResendOtpRequest(BaseModel):
    email: str
    purpose: str = "signup"


def _extract_bearer(authorization: Optional[str]) -> Optional[str]:
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return None


@router.get("/health")
async def auth_health():
    db_ok = False
    db_err = None
    if _db is not None:
        try:
            await _db.command("ping")
            db_ok = True
        except Exception as exc:
            db_err = str(exc)
    return {
        "ok": True,
        "service": "liquiditylens-fastapi-auth",
        "db": {"provider": "mongodb", "connected": db_ok, "error": db_err},
        "smtp": {
            "configured": bool(_get_smtp_password()),
            "user": _get_smtp_user(),
            "host": os.environ.get("SMTP_HOST", "smtp.gmail.com"),
        },
        "resend": {
            "configured": bool(os.environ.get("RESEND_API_KEY")),
            "from": os.environ.get("RESEND_FROM", DEFAULT_RESEND_FROM),
        },
        "emailConfigured": _is_email_configured(),
        "adminKeyConfigured": bool(os.environ.get("ADMIN_API_KEY")),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@router.post("/auth/signup", status_code=201)
async def signup(payload: SignupRequest):
    if _db is None:
        raise HTTPException(status_code=503, detail="Database not initialized")
    await _ensure_indexes()

    clean_email = payload.email.strip().lower()
    if not EMAIL_RE.match(clean_email):
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")

    existing = await _db.users.find_one({"email": clean_email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists. Please sign in instead.")

    admin_email = (os.environ.get("ADMIN_EMAIL") or "").strip().lower()
    role = "admin" if admin_email and clean_email == admin_email else "user"
    otp_ready = bool(_get_smtp_password())
    now_iso = datetime.now(timezone.utc).isoformat()

    user_doc = {
        "id": str(uuid.uuid4()),
        "name": payload.name.strip(),
        "email": clean_email,
        "passwordHash": hash_password(payload.password),
        "role": role,
        "emailVerified": not otp_ready,
        "loginCount": 0 if otp_ready else 1,
        "createdAt": now_iso,
        "lastLoginAt": None if otp_ready else now_iso,
    }
    await _db.users.insert_one(dict(user_doc))
    clean_user = normalize_user(user_doc)

    if not otp_ready:
        token = sign_token({"sub": clean_user["id"], "email": clean_user["email"], "role": clean_user["role"]})
        welcome_res = await send_login_welcome_email(to=clean_user["email"], name=clean_user["name"], login_count=1)
        return {
            "requiresVerification": False,
            "emailSent": bool(welcome_res.get("sent")),
            "emailNotification": welcome_res,
            "token": token,
            "user": clean_user,
        }

    code = generate_otp_code()
    await _db.email_otps.delete_many({"email": clean_email, "purpose": "signup"})
    await _db.email_otps.insert_one(
        {
            "id": str(uuid.uuid4()),
            "email": clean_email,
            "purpose": "signup",
            "codeHash": hash_otp(clean_email, "signup", code),
            "attempts": 0,
            "expiresAt": (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat(),
            "createdAt": now_iso,
        }
    )
    otp_res = await send_otp_email_via_smtp(clean_email, clean_user["name"], code, "signup")
    return {
        "requiresVerification": True,
        "emailSent": bool(otp_res.get("sent")),
        "provider": otp_res.get("provider"),
        "emailError": otp_res.get("error"),
        "user": clean_user,
    }


@router.post("/auth/verify-otp")
async def verify_otp(payload: VerifyOtpRequest):
    if _db is None:
        raise HTTPException(status_code=503, detail="Database not initialized")
    clean_email = payload.email.strip().lower()
    code = payload.code.strip()
    purpose = "login" if payload.purpose == "login" else "signup"
    if not EMAIL_RE.match(clean_email) or not re.match(r"^\d{6}$", code):
        raise HTTPException(status_code=400, detail="Valid email and 6-digit code are required.")

    user = await _db.users.find_one({"email": clean_email}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="No account found for this email.")

    otp_rec = await _db.email_otps.find_one({"email": clean_email, "purpose": purpose})
    if not otp_rec:
        raise HTTPException(status_code=400, detail="No active verification code found. Request a new code.")
    if datetime.fromisoformat(otp_rec["expiresAt"]) < datetime.now(timezone.utc):
        await _db.email_otps.delete_one({"id": otp_rec["id"]})
        raise HTTPException(status_code=400, detail="Verification code has expired. Request a new code.")
    if otp_rec.get("attempts", 0) >= 5:
        raise HTTPException(status_code=400, detail="Too many failed attempts. Please request a new code.")
    if otp_rec.get("codeHash") != hash_otp(clean_email, purpose, code):
        await _db.email_otps.update_one({"id": otp_rec["id"]}, {"$inc": {"attempts": 1}})
        raise HTTPException(status_code=400, detail="Invalid verification code.")

    await _db.email_otps.delete_one({"id": otp_rec["id"]})
    now_iso = datetime.now(timezone.utc).isoformat()
    await _db.users.update_one(
        {"id": user["id"]},
        {"$set": {"emailVerified": True, "lastLoginAt": now_iso}, "$inc": {"loginCount": 1}},
    )
    updated = await _db.users.find_one({"id": user["id"]}, {"_id": 0})
    clean_user = normalize_user(updated)
    token = sign_token({"sub": clean_user["id"], "email": clean_user["email"], "role": clean_user["role"]})
    email_notification = await send_login_welcome_email(
        to=clean_user["email"],
        name=clean_user["name"],
        login_count=clean_user["loginCount"],
    )
    return {
        "verified": True,
        "token": token,
        "user": clean_user,
        "emailNotification": {
            "sent": bool(email_notification.get("sent")),
            "provider": email_notification.get("provider"),
            "id": email_notification.get("id"),
            "error": email_notification.get("error"),
        },
    }


@router.post("/auth/resend-otp")
async def resend_otp(payload: ResendOtpRequest):
    if _db is None:
        raise HTTPException(status_code=503, detail="Database not initialized")
    clean_email = payload.email.strip().lower()
    purpose = "login" if payload.purpose == "login" else "signup"
    user = await _db.users.find_one({"email": clean_email}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="No account found with this email.")
    if not _get_smtp_password() and not os.environ.get("RESEND_API_KEY"):
        raise HTTPException(status_code=400, detail="GMAIL_APP_PASSWORD is not configured for OTP delivery.")

    code = generate_otp_code()
    await _db.email_otps.delete_many({"email": clean_email, "purpose": purpose})
    await _db.email_otps.insert_one(
        {
            "id": str(uuid.uuid4()),
            "email": clean_email,
            "purpose": purpose,
            "codeHash": hash_otp(clean_email, purpose, code),
            "attempts": 0,
            "expiresAt": (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat(),
            "createdAt": datetime.now(timezone.utc).isoformat(),
        }
    )
    otp_res = await send_otp_email_via_smtp(clean_email, user.get("name", ""), code, purpose)
    if not otp_res.get("sent"):
        raise HTTPException(status_code=502, detail=otp_res.get("error") or "Failed to send OTP email.")
    return {"emailSent": True, "provider": otp_res.get("provider"), "message": f"Verification code sent to {clean_email}"}


@router.post("/auth/login")
async def login(payload: LoginRequest):
    if _db is None:
        raise HTTPException(status_code=503, detail="Database not initialized")
    clean_email = payload.email.strip().lower()
    user = await _db.users.find_one({"email": clean_email}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    if payload.mode == "otp":
        if not _get_smtp_password() and not os.environ.get("RESEND_API_KEY"):
            raise HTTPException(status_code=400, detail="GMAIL_APP_PASSWORD is not configured for OTP login.")
        code = generate_otp_code()
        await _db.email_otps.delete_many({"email": clean_email, "purpose": "login"})
        await _db.email_otps.insert_one(
            {
                "id": str(uuid.uuid4()),
                "email": clean_email,
                "purpose": "login",
                "codeHash": hash_otp(clean_email, "login", code),
                "attempts": 0,
                "expiresAt": (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat(),
                "createdAt": datetime.now(timezone.utc).isoformat(),
            }
        )
        otp_res = await send_otp_email_via_smtp(clean_email, user.get("name", ""), code, "login")
        if not otp_res.get("sent"):
            raise HTTPException(status_code=502, detail=otp_res.get("error") or "Failed to send login OTP.")
        return {"requiresOtp": True, "emailSent": True, "purpose": "login", "email": clean_email}

    if not payload.password or not verify_password(password=payload.password, stored_hash=user.get("passwordHash", "")):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    if not user.get("emailVerified") and _get_smtp_password():
        code = generate_otp_code()
        await _db.email_otps.delete_many({"email": clean_email, "purpose": "signup"})
        await _db.email_otps.insert_one(
            {
                "id": str(uuid.uuid4()),
                "email": clean_email,
                "purpose": "signup",
                "codeHash": hash_otp(clean_email, "signup", code),
                "attempts": 0,
                "expiresAt": (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat(),
                "createdAt": datetime.now(timezone.utc).isoformat(),
            }
        )
        otp_res = await send_otp_email_via_smtp(clean_email, user.get("name", ""), code, "signup")
        return {
            "requiresVerification": True,
            "purpose": "signup",
            "email": clean_email,
            "emailSent": bool(otp_res.get("sent")),
            "emailError": otp_res.get("error"),
        }

    now_iso = datetime.now(timezone.utc).isoformat()
    await _db.users.update_one(
        {"id": user["id"]},
        {"$set": {"emailVerified": True, "lastLoginAt": now_iso}, "$inc": {"loginCount": 1}},
    )
    updated = await _db.users.find_one({"id": user["id"]}, {"_id": 0})
    clean_user = normalize_user(updated)
    token = sign_token({"sub": clean_user["id"], "email": clean_user["email"], "role": clean_user["role"]})

    email_notification = await send_login_welcome_email(
        to=clean_user["email"],
        name=clean_user["name"],
        login_count=clean_user["loginCount"],
    )

    return {
        "token": token,
        "user": clean_user,
        "emailNotification": {
            "sent": bool(email_notification.get("sent")),
            "provider": email_notification.get("provider"),
            "id": email_notification.get("id"),
            "error": email_notification.get("error"),
        },
    }


@router.get("/auth/me")
async def get_me(authorization: Optional[str] = Header(default=None)):
    if _db is None:
        raise HTTPException(status_code=503, detail="Database not initialized")
    claims = verify_token(_extract_bearer(authorization))
    if not claims or not claims.get("sub"):
        raise HTTPException(status_code=401, detail="Unauthorized")
    user = await _db.users.find_one({"id": claims["sub"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Session user no longer exists")
    return {"user": normalize_user(user)}


async def _is_admin(authorization: Optional[str], x_admin_key: Optional[str]) -> bool:
    configured_key = os.environ.get("ADMIN_API_KEY") or ""
    if configured_key and x_admin_key and x_admin_key == configured_key:
        return True
    claims = verify_token(_extract_bearer(authorization))
    if claims and claims.get("sub") and _db is not None:
        user = await _db.users.find_one({"id": claims["sub"]}, {"_id": 0})
        if user and user.get("role") == "admin":
            return True
        admin_email = (os.environ.get("ADMIN_EMAIL") or "").strip().lower()
        if user and admin_email and user.get("email") == admin_email:
            return True
    return False


@router.get("/auth/users")
async def list_registered_users(
    q: str = Query(default=""),
    verified: str = Query(default="all"),
    limit: int = Query(default=200, ge=1, le=500),
    authorization: Optional[str] = Header(default=None),
    x_admin_key: Optional[str] = Header(default=None),
):
    if _db is None:
        raise HTTPException(status_code=503, detail="Database not initialized")
    if not await _is_admin(authorization, x_admin_key):
        raise HTTPException(status_code=403, detail="Admin access required.")

    filt = {}
    clean_q = q.strip()
    if clean_q:
        esc = re.escape(clean_q)
        filt["$or"] = [{"name": {"$regex": esc, "$options": "i"}}, {"email": {"$regex": esc, "$options": "i"}}]
    if verified == "verified":
        filt["emailVerified"] = True
    elif verified == "unverified":
        filt["emailVerified"] = False

    docs = await _db.users.find(filt, {"_id": 0, "passwordHash": 0}).sort("createdAt", -1).to_list(limit)
    total = await _db.users.count_documents({})
    verified_cnt = await _db.users.count_documents({"emailVerified": True})
    cutoff = (datetime.now(timezone.utc) - timedelta(hours=24)).isoformat()
    recent_cnt = await _db.users.count_documents({"createdAt": {"$gte": cutoff}})

    return {
        "users": [normalize_user(d) for d in docs],
        "stats": {
            "total": total,
            "verified": verified_cnt,
            "unverified": max(0, total - verified_cnt),
            "recent24h": recent_cnt,
        },
        "db": {"provider": "mongodb", "connected": True},
    }


@router.delete("/auth/users")
async def delete_registered_user(
    id: str = Query(...),
    authorization: Optional[str] = Header(default=None),
    x_admin_key: Optional[str] = Header(default=None),
):
    if _db is None:
        raise HTTPException(status_code=503, detail="Database not initialized")
    if not await _is_admin(authorization, x_admin_key):
        raise HTTPException(status_code=403, detail="Admin access required.")
    res = await _db.users.delete_one({"id": id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"deleted": True, "id": id}
