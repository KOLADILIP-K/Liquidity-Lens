import asyncio
import os
import sys
from pathlib import Path
from unittest.mock import AsyncMock, patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import auth  # noqa: E402


class FakeCursor:
    def __init__(self, docs):
        self._docs = list(docs)

    def sort(self, field, direction):
        self._docs.sort(key=lambda d: d.get(field) or "", reverse=(direction == -1))
        return self

    async def to_list(self, limit):
        return self._docs[:limit]


class FakeCollection:
    def __init__(self):
        self.docs = []

    async def create_index(self, *args, **kwargs):
        return "idx"

    def _matches(self, doc, filt):
        if not filt:
            return True
        for k, v in filt.items():
            if k == "$or":
                if not any(self._matches(doc, sub) for sub in v):
                    return False
            elif isinstance(v, dict) and "$gte" in v:
                if (doc.get(k) or "") < v["$gte"]:
                    return False
            elif isinstance(v, dict) and "$regex" in v:
                import re
                if not re.search(v["$regex"], str(doc.get(k) or ""), re.I):
                    return False
            elif doc.get(k) != v:
                return False
        return True

    def _project(self, doc, proj):
        res = dict(doc)
        if proj:
            for k, val in proj.items():
                if val == 0:
                    res.pop(k, None)
        return res

    async def find_one(self, filt, proj=None):
        for d in self.docs:
            if self._matches(d, filt):
                return self._project(d, proj)
        return None

    def find(self, filt=None, proj=None):
        matched = [self._project(d, proj) for d in self.docs if self._matches(d, filt or {})]
        return FakeCursor(matched)

    async def insert_one(self, doc):
        self.docs.append(dict(doc))

    async def update_one(self, filt, update):
        for d in self.docs:
            if self._matches(d, filt):
                for k, v in update.get("$set", {}).items():
                    d[k] = v
                for k, v in update.get("$inc", {}).items():
                    d[k] = (d.get(k) or 0) + v
                return

    async def delete_one(self, filt):
        for i, d in enumerate(self.docs):
            if self._matches(d, filt):
                self.docs.pop(i)
                return type("Res", (), {"deleted_count": 1})()
        return type("Res", (), {"deleted_count": 0})()

    async def delete_many(self, filt):
        self.docs = [d for d in self.docs if not self._matches(d, filt)]

    async def count_documents(self, filt):
        return sum(1 for d in self.docs if self._matches(d, filt or {}))


class FakeDb:
    def __init__(self):
        self.users = FakeCollection()
        self.email_otps = FakeCollection()

    async def command(self, name):
        return {"ok": 1}


def make_client():
    fake_db = FakeDb()
    auth.init_auth_db(fake_db)
    app = FastAPI()
    app.include_router(auth.router)
    return TestClient(app), fake_db


def test_signup_login_and_users_db_without_resend(monkeypatch):
    monkeypatch.delenv("RESEND_API_KEY", raising=False)
    monkeypatch.setenv("ADMIN_API_KEY", "secret-admin-key")
    monkeypatch.setenv("AUTH_JWT_SECRET", "test-jwt-secret-123")

    client, _ = make_client()

    r = client.post("/api/auth/signup", json={"name": "Alice Quant", "email": "alice@desk.io", "password": "Password123!"})
    assert r.status_code == 201
    data = r.json()
    assert data["token"]
    assert data["user"]["email"] == "alice@desk.io"

    # Duplicate email fails
    dup = client.post("/api/auth/signup", json={"name": "Alice 2", "email": "alice@desk.io", "password": "Password123!"})
    assert dup.status_code == 409

    # Login succeeds
    login_res = client.post("/api/auth/login", json={"email": "alice@desk.io", "password": "Password123!"})
    assert login_res.status_code == 200
    tok = login_res.json()["token"]

    # /me returns user
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {tok}"})
    assert me.status_code == 200
    assert me.json()["user"]["loginCount"] == 2

    # /users denied without admin key
    denied = client.get("/api/auth/users", headers={"Authorization": f"Bearer {tok}"})
    assert denied.status_code == 403

    # /users returns registered user with admin key
    users_res = client.get("/api/auth/users", headers={"X-Admin-Key": "secret-admin-key"})
    assert users_res.status_code == 200
    assert users_res.json()["stats"]["total"] == 1
    assert users_res.json()["users"][0]["email"] == "alice@desk.io"


def test_signup_resend_otp_verification_flow(monkeypatch):
    monkeypatch.setenv("RESEND_API_KEY", "re_test_key")
    monkeypatch.setenv("AUTH_JWT_SECRET", "test-jwt-secret-123")
    client, fake_db = make_client()

    sent_payloads = []

    async def fake_send(to, name, code, purpose="signup"):
        sent_payloads.append({"to": to, "name": name, "code": code, "purpose": purpose})
        return {"sent": True, "id": "email_123"}

    with patch.object(auth, "send_verification_otp_email", side_effect=fake_send):
        r = client.post("/api/auth/signup", json={"name": "Bob", "email": "bob@desk.io", "password": "Password123!"})
        assert r.status_code == 201
        body = r.json()
        assert body["requiresVerification"] is True
        assert body["emailSent"] is True
        assert len(sent_payloads) == 1
        code = sent_payloads[0]["code"]

        # Verify OTP
        ver = client.post("/api/auth/verify-otp", json={"email": "bob@desk.io", "code": code, "purpose": "signup"})
        assert ver.status_code == 200
        assert ver.json()["verified"] is True
        assert ver.json()["token"]
        assert fake_db.users.docs[0]["emailVerified"] is True
