const { sendJson, readJsonBody, isValidEmail, withHandler } = require("../_lib/http");
const { verifyPassword, signToken } = require("../_lib/crypto");
const { findUserByEmail, recordUserLogin, normalizeUser } = require("../_lib/db");
const { sendWelcomeEmail } = require("../_lib/mailer");

module.exports = withHandler(["POST"], async (req, res) => {
  const body = await readJsonBody(req);
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");

  if (!isValidEmail(email)) {
    return sendJson(res, 400, { error: "Please enter a valid email address." });
  }

  const user = await findUserByEmail(email);
  if (!user) {
    return sendJson(res, 401, { error: "Invalid email or password." });
  }

  const storedHash = user.password_hash || user.passwordHash;
  if (!password || !verifyPassword(password, storedHash)) {
    return sendJson(res, 401, { error: "Invalid email or password." });
  }

  const updated = await recordUserLogin(user.id);
  const normalized = normalizeUser(updated || user);
  const token = signToken({
    sub: normalized.id,
    email: normalized.email,
    role: normalized.role,
  });

  const emailNotification = await sendWelcomeEmail({
    to: normalized.email,
    name: normalized.name,
    loginCount: normalized.loginCount,
  });

  return sendJson(res, 200, {
    token,
    user: normalized,
    emailNotification: {
      sent: Boolean(emailNotification.sent),
      id: emailNotification.id || null,
      error: emailNotification.error || null,
    },
  });
});
