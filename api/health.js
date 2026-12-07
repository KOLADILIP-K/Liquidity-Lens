const { sendJson, withHandler } = require("./_lib/http");
const { getDbInfo } = require("./_lib/db");

module.exports = withHandler(["GET"], async (_req, res) => {
  const db = await getDbInfo();
  const resendConfigured = Boolean(process.env.RESEND_API_KEY);
  const adminKeyConfigured = Boolean(process.env.ADMIN_API_KEY);

  return sendJson(res, 200, {
    ok: true,
    service: "liquiditylens-vercel-auth",
    db,
    resend: {
      configured: resendConfigured,
      from: process.env.RESEND_FROM || "LiquidityLens <onboarding@resend.dev>",
    },
    adminKeyConfigured,
    timestamp: new Date().toISOString(),
  });
});
