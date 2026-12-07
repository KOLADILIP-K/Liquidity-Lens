const DEFAULT_ALLOWED = [
  "https://koladilip-k.github.io",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:5173",
];

function resolveCorsOrigin(req) {
  const origin = req.headers?.origin || "";
  const rawEnv = process.env.ALLOWED_ORIGINS || "";
  const allowed = rawEnv
    ? rawEnv.split(",").map((s) => s.trim()).filter(Boolean)
    : DEFAULT_ALLOWED;

  if (allowed.includes("*")) return "*";
  if (origin && (allowed.includes(origin) || origin.endsWith(".vercel.app"))) {
    return origin;
  }
  return allowed[0] || "*";
}

function applyCors(req, res) {
  const allowOrigin = resolveCorsOrigin(req);
  res.setHeader("Access-Control-Allow-Origin", allowOrigin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization,X-Admin-Key");
  res.setHeader("Access-Control-Max-Age", "86400");
}

function sendJson(res, statusCode, data) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function getBearerToken(req) {
  const header = req.headers?.authorization || req.headers?.Authorization || "";
  if (typeof header === "string" && header.toLowerCase().startsWith("bearer ")) {
    return header.slice(7).trim();
  }
  return null;
}

function isValidEmail(email) {
  if (typeof email !== "string") return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

function withHandler(methods, handler) {
  return async (req, res) => {
    applyCors(req, res);
    if (req.method === "OPTIONS") {
      res.statusCode = 204;
      return res.end();
    }
    if (!methods.includes(req.method)) {
      return sendJson(res, 405, { error: `Method ${req.method} not allowed` });
    }
    try {
      return await handler(req, res);
    } catch (err) {
      console.error("API Error:", err);
      const status = err.statusCode || 500;
      return sendJson(res, status, { error: err.message || "Internal server error" });
    }
  };
}

module.exports = {
  applyCors,
  sendJson,
  readJsonBody,
  getBearerToken,
  isValidEmail,
  withHandler,
};
