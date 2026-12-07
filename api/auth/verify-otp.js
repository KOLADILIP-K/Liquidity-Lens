const { sendJson, readJsonBody, isValidEmail, withHandler } = require("../_lib/http");
const { hashOtp, signToken } = require("../_lib/crypto");
const { findUserByEmail, verifyAndConsumeOtp, markUserVerified, normalizeUser } = require("../_lib/db");
const { sendWelcomeEmail } = require("../_lib/mailer");

module.exports = withHandler(["POST"], async (req, res) => {
  const body = await readJsonBody(req);
  const email = String(body.email || "").trim().toLowerCase();
  const code = String(body.code || body.otp || "").trim();
  const purpose = body.purpose === "login" ? "login" : "signup";

  if (!isValidEmail(email)) {
    return sendJson(res, 400, { error: "Valid email is required." });
  }
  if (!/^\d{6}$/.test(code)) {
    return sendJson(res, 400, { error: "Please enter the 6-digit verification code." });
  }

  const user = await findUserByEmail(email);
  if (!user) {
    return sendJson(res, 404, { error: "No account found for this email." });
  }

  const otpCheck = await verifyAndConsumeOtp({
    email,
    purpose,
    codeHash: hashOtp(email, purpose, code),
  });

  if (!otpCheck.ok) {
    return sendJson(res, 400, { error: otpCheck.error });
  }

  const wasVerified = Boolean(user.email_verified ?? user.emailVerified);
  const updated = await markUserVerified(user.id);
  const normalized = normalizeUser(updated || user);

  let welcomeEmail = { sent: false };
  if (!wasVerified && process.env.RESEND_API_KEY) {
    welcomeEmail = await sendWelcomeEmail({ to: normalized.email, name: normalized.name });
  }

  const token = signToken({
    sub: normalized.id,
    email: normalized.email,
    role: normalized.role,
  });

  return sendJson(res, 200, {
    verified: true,
    token,
    user: normalized,
    welcomeEmailSent: Boolean(welcomeEmail.sent),
  });
});
