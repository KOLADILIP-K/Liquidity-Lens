const { sendJson, readJsonBody, isValidEmail, withHandler } = require("../_lib/http");
const { verifyPassword, signToken, generateOtpCode, hashOtp } = require("../_lib/crypto");
const { findUserByEmail, recordUserLogin, saveOtp, normalizeUser } = require("../_lib/db");
const { sendVerificationOtpEmail } = require("../_lib/mailer");

module.exports = withHandler(["POST"], async (req, res) => {
  const body = await readJsonBody(req);
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  const mode = body.mode === "otp" ? "otp" : "password";

  if (!isValidEmail(email)) {
    return sendJson(res, 400, { error: "Please enter a valid email address." });
  }

  const user = await findUserByEmail(email);
  if (!user) {
    return sendJson(res, 401, { error: "Invalid email or password." });
  }

  if (mode === "otp") {
    if (!process.env.RESEND_API_KEY) {
      return sendJson(res, 400, {
        error: "Passwordless email sign-in requires RESEND_API_KEY in Vercel environment variables.",
      });
    }
    const code = generateOtpCode();
    await saveOtp({
      email,
      purpose: "login",
      codeHash: hashOtp(email, "login", code),
      ttlMinutes: 15,
    });
    const emailRes = await sendVerificationOtpEmail({
      to: email,
      name: user.name,
      code,
      purpose: "login",
    });
    if (!emailRes.sent) {
      return sendJson(res, 502, { error: emailRes.error || "Failed to send sign-in code via Resend." });
    }
    return sendJson(res, 200, {
      requiresOtp: true,
      emailSent: true,
      purpose: "login",
      email,
      message: `A 6-digit sign-in code has been sent to ${email}.`,
    });
  }

  const storedHash = user.password_hash || user.passwordHash;
  if (!password || !verifyPassword(password, storedHash)) {
    return sendJson(res, 401, { error: "Invalid email or password." });
  }

  const isVerified = Boolean(user.email_verified ?? user.emailVerified);
  if (!isVerified && process.env.RESEND_API_KEY) {
    const code = generateOtpCode();
    await saveOtp({
      email,
      purpose: "signup",
      codeHash: hashOtp(email, "signup", code),
      ttlMinutes: 15,
    });
    const emailRes = await sendVerificationOtpEmail({
      to: email,
      name: user.name,
      code,
      purpose: "signup",
    });
    return sendJson(res, 200, {
      requiresVerification: true,
      purpose: "signup",
      email,
      emailSent: Boolean(emailRes.sent),
      emailError: emailRes.error,
    });
  }

  const updated = await recordUserLogin(user.id);
  const normalized = normalizeUser(updated || user);
  const token = signToken({
    sub: normalized.id,
    email: normalized.email,
    role: normalized.role,
  });

  return sendJson(res, 200, {
    token,
    user: normalized,
  });
});
