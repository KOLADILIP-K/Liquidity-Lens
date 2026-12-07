const { sendJson, getBearerToken, withHandler } = require("../_lib/http");
const { verifyToken } = require("../_lib/crypto");
const { findUserById, normalizeUser } = require("../_lib/db");

module.exports = withHandler(["GET"], async (req, res) => {
  const token = getBearerToken(req);
  const claims = verifyToken(token);
  if (!claims?.sub) {
    return sendJson(res, 401, { error: "Unauthorized" });
  }

  const user = await findUserById(claims.sub);
  if (!user) {
    return sendJson(res, 401, { error: "Session user no longer exists" });
  }

  return sendJson(res, 200, { user: normalizeUser(user) });
});
