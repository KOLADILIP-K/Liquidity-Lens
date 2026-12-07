const { sendJson, readJsonBody, isValidEmail, withHandler } = require("../_lib/http");
const { hashPassword, generateOtpCode, hashOtp, signToken } = require("../_lib/crypto");
const { findUserByEmail, createUser, saveOtp, recordUserLogin, normalizeUser } = require("../_lib/db");
const { sendVerificationOtpEmail, sendWelcomeEmail } = require("../_lib/mailer");

module.exports = withHandler(["POST"], async (req, res) => {
  const body = await readJsonBody(req);
  const name = String(body.name || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");

  if (name.length < 2) {
    return sendJson(res, 400, { error: "Please enter your full name (at least 2 characters)." });
  }
  if (!isValidEmail(email)) {
    return sendJson(res, 400, { error: "Please enter a valid email address." });
  }
  if (password.length < 8) {
    return sendJson(res, 400, { error: "Password must be at least 8 characters long." });
  }

  const existing = await findUserByEmail(email);
  if (existing) {
    return sendJson(res, 409, { error: "An account with this email already exists. Please sign in instead." });
  }

  const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const role = adminEmail && email === adminEmail ? "admin" : "user";
  const resendConfigured = Boolean(process.env.RESEND_API_KEY);

  const created = await createUser({
    name,
    email,
    passwordHash: hashPassword(password),
    role,
    emailVerified: !resendConfigured,
  });

  if (!resendConfigured) {
    const loggedIn = await recordUserLogin(created.id);
    const user = normalizeUser(loggedIn || created);
    const token = signToken({ sub: user.id, email: user.email, role: user.role });
    return sendJson(res, 201, {
      requiresVerification: false,
      emailSent: false,
      notice: "Account registered in database. Add RESEND_API_KEY in Vercel to enable verification emails.",
      token,
      user,
    });
  }

  const code = generateOtpCode();
  await saveOtp({
    email,
    purpose: "signup",
    codeHash: hashOtp(email, "signup", code),
    ttlMinutes: 15,
  });

  const emailRes = await sendVerificationOtpEmail({ to: email, name, code, purpose: "signup" });
  if (!emailRes.sent) {
    return sendJson(res, 201, {
      requiresVerification: true,
      emailSent: false,
      emailError: emailRes.error,
      user: normalizeUser(created),
    });
  }

  return sendJson(res, 201, {
    requiresVerification: true,
    emailSent: true,
    emailId: emailRes.id,
    user: normalizeUser(created),
  });
});
