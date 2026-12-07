const { sendJson, readJsonBody, isValidEmail, withHandler } = require("../_lib/http");
const { generateOtpCode, hashOtp } = require("../_lib/crypto");
const { findUserByEmail, saveOtp } = require("../_lib/db");
const { sendVerificationOtpEmail } = require("../_lib/mailer");

module.exports = withHandler(["POST"], async (req, res) => {
  const body = await readJsonBody(req);
  const email = String(body.email || "").trim().toLowerCase();
  const purpose = body.purpose === "login" ? "login" : "signup";

  if (!isValidEmail(email)) {
    return sendJson(res, 400, { error: "Valid email is required." });
  }

  const user = await findUserByEmail(email);
  if (!user) {
    return sendJson(res, 404, { error: "No account found with this email." });
  }

  if (!process.env.RESEND_API_KEY) {
    return sendJson(res, 400, {
      error: "RESEND_API_KEY is not configured in Vercel environment variables.",
    });
  }

  const code = generateOtpCode();
  await saveOtp({
    email,
    purpose,
    codeHash: hashOtp(email, purpose, code),
    ttlMinutes: 15,
  });

  const emailRes = await sendVerificationOtpEmail({
    to: email,
    name: user.name,
    code,
    purpose,
  });

  if (!emailRes.sent) {
    return sendJson(res, 502, {
      error: emailRes.error || "Failed to send email via Resend.",
    });
  }

  return sendJson(res, 200, {
    emailSent: true,
    emailId: emailRes.id,
    message: `Verification code sent to ${email}`,
  });
});
