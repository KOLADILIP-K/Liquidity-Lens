const { sendJson, getBearerToken, withHandler } = require("../_lib/http");
const { verifyToken } = require("../_lib/crypto");
const { listUsers, deleteUserById, findUserById, getDbInfo } = require("../_lib/db");

async function isAuthorizedAdmin(req) {
  const configuredAdminKey = process.env.ADMIN_API_KEY || "";
  const headerKey = req.headers?.["x-admin-key"] || req.headers?.["X-Admin-Key"] || "";
  if (configuredAdminKey && headerKey && headerKey === configuredAdminKey) {
    return true;
  }

  const token = getBearerToken(req);
  const claims = verifyToken(token);
  if (claims?.sub) {
    const user = await findUserById(claims.sub);
    if (user && user.role === "admin") return true;
    const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
    if (user && adminEmail && user.email === adminEmail) return true;
  }
  return false;
}

module.exports = withHandler(["GET", "DELETE"], async (req, res) => {
  const ok = await isAuthorizedAdmin(req);
  if (!ok) {
    return sendJson(res, 403, {
      error: "Admin access required. Provide a valid Admin API Key or sign in with ADMIN_EMAIL.",
    });
  }

  const url = new URL(req.url, "http://localhost");
  if (req.method === "GET") {
    const query = url.searchParams.get("q") || "";
    const verifiedFilter = url.searchParams.get("verified") || "all";
    const limit = Math.min(500, Math.max(1, Number(url.searchParams.get("limit") || 200)));
    const [result, dbInfo] = await Promise.all([
      listUsers({ query, verifiedFilter, limit }),
      getDbInfo(),
    ]);
    return sendJson(res, 200, { ...result, db: dbInfo });
  }

  const userId = url.searchParams.get("id");
  if (!userId) {
    return sendJson(res, 400, { error: "Missing user id query parameter (?id=...)" });
  }
  const deleted = await deleteUserById(userId);
  if (!deleted) {
    return sendJson(res, 404, { error: "User not found" });
  }
  return sendJson(res, 200, { deleted: true, id: userId });
});
