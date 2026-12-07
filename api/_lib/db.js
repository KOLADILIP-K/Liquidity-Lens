const crypto = require("node:crypto");

function detectProvider() {
  if (process.env.MONGODB_URI || process.env.MONGO_URL) return "mongodb";
  if (process.env.DATABASE_URL || process.env.POSTGRES_URL) return "postgres";
  return null;
}

async function getMongoDb() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URL;
  if (!uri) throw new Error("MONGODB_URI is not set");
  if (!globalThis.__llMongoPromise) {
    const { MongoClient } = require("mongodb");
    const client = new MongoClient(uri, { maxPoolSize: 5 });
    globalThis.__llMongoPromise = client.connect().then(async (connected) => {
      const db = connected.db(process.env.DB_NAME || process.env.MONGODB_DB || "liquiditylens");
      await db.collection("users").createIndex({ email: 1 }, { unique: true });
      await db.collection("email_otps").createIndex({ email: 1, purpose: 1 });
      return db;
    });
  }
  return globalThis.__llMongoPromise;
}

async function getPgPool() {
  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!connectionString) throw new Error("DATABASE_URL / POSTGRES_URL is not set");
  if (!globalThis.__llPgPool) {
    const { Pool } = require("pg");
    const isLocal = /localhost|127\.0\.0\.1/i.test(connectionString);
    globalThis.__llPgPool = new Pool({
      connectionString,
      ssl: isLocal ? false : { rejectUnauthorized: false },
      max: 5,
    });
  }
  if (!globalThis.__llPgSchemaPromise) {
    globalThis.__llPgSchemaPromise = (async () => {
      await globalThis.__llPgPool.query(`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'user',
          email_verified BOOLEAN NOT NULL DEFAULT FALSE,
          login_count INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          last_login_at TIMESTAMPTZ
        );
        CREATE TABLE IF NOT EXISTS email_otps (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL,
          purpose TEXT NOT NULL,
          code_hash TEXT NOT NULL,
          attempts INTEGER NOT NULL DEFAULT 0,
          expires_at TIMESTAMPTZ NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_email_otps_lookup ON email_otps (email, purpose);
      `);
    })();
  }
  await globalThis.__llPgSchemaPromise;
  return globalThis.__llPgPool;
}

function normalizeUser(doc) {
  if (!doc) return null;
  return {
    id: doc.id,
    name: doc.name,
    email: doc.email,
    role: doc.role || "user",
    emailVerified: Boolean(doc.email_verified ?? doc.emailVerified),
    loginCount: Number(doc.login_count ?? doc.loginCount ?? 0),
    createdAt: doc.created_at ? new Date(doc.created_at).toISOString() : doc.createdAt || null,
    lastLoginAt: doc.last_login_at ? new Date(doc.last_login_at).toISOString() : doc.lastLoginAt || null,
  };
}

async function getDbInfo() {
  const provider = detectProvider();
  if (!provider) {
    return {
      provider: null,
      connected: false,
      error: "No database configured. Set MONGODB_URI (MongoDB Atlas) or DATABASE_URL (Supabase/Neon Postgres) in Vercel.",
    };
  }
  try {
    if (provider === "mongodb") {
      const db = await getMongoDb();
      await db.command({ ping: 1 });
      return { provider: "mongodb", connected: true };
    }
    const pool = await getPgPool();
    await pool.query("SELECT 1");
    return { provider: "postgres", connected: true };
  } catch (err) {
    return { provider, connected: false, error: err.message };
  }
}

function requireProvider() {
  const provider = detectProvider();
  if (!provider) {
    const err = new Error(
      "Database not configured on Vercel. Add MONGODB_URI or DATABASE_URL in Vercel Environment Variables."
    );
    err.statusCode = 503;
    throw err;
  }
  return provider;
}

async function findUserByEmail(email) {
  const clean = String(email).trim().toLowerCase();
  const provider = requireProvider();
  if (provider === "mongodb") {
    const db = await getMongoDb();
    return db.collection("users").findOne({ email: clean }, { projection: { _id: 0 } });
  }
  const pool = await getPgPool();
  const { rows } = await pool.query("SELECT * FROM users WHERE email = $1 LIMIT 1", [clean]);
  return rows[0] || null;
}

async function findUserById(id) {
  const provider = requireProvider();
  if (provider === "mongodb") {
    const db = await getMongoDb();
    return db.collection("users").findOne({ id }, { projection: { _id: 0 } });
  }
  const pool = await getPgPool();
  const { rows } = await pool.query("SELECT * FROM users WHERE id = $1 LIMIT 1", [id]);
  return rows[0] || null;
}

async function createUser({ name, email, passwordHash, role = "user", emailVerified = false }) {
  const cleanEmail = String(email).trim().toLowerCase();
  const provider = requireProvider();
  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();

  if (provider === "mongodb") {
    const db = await getMongoDb();
    const doc = {
      id,
      name: String(name).trim(),
      email: cleanEmail,
      passwordHash,
      role,
      emailVerified,
      loginCount: 0,
      createdAt: nowIso,
      lastLoginAt: null,
    };
    await db.collection("users").insertOne({ ...doc });
    return doc;
  }

  const pool = await getPgPool();
  const { rows } = await pool.query(
    `INSERT INTO users (id, name, email, password_hash, role, email_verified, login_count, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, 0, $7)
     RETURNING *`,
    [id, String(name).trim(), cleanEmail, passwordHash, role, emailVerified, nowIso]
  );
  return rows[0];
}

async function markUserVerified(userId) {
  const provider = requireProvider();
  const nowIso = new Date().toISOString();
  if (provider === "mongodb") {
    const db = await getMongoDb();
    await db.collection("users").updateOne(
      { id: userId },
      { $set: { emailVerified: true, lastLoginAt: nowIso }, $inc: { loginCount: 1 } }
    );
    return findUserById(userId);
  }
  const pool = await getPgPool();
  const { rows } = await pool.query(
    `UPDATE users SET email_verified = TRUE, last_login_at = $2, login_count = login_count + 1
     WHERE id = $1 RETURNING *`,
    [userId, nowIso]
  );
  return rows[0] || null;
}

async function recordUserLogin(userId) {
  const provider = requireProvider();
  const nowIso = new Date().toISOString();
  if (provider === "mongodb") {
    const db = await getMongoDb();
    await db.collection("users").updateOne(
      { id: userId },
      { $set: { lastLoginAt: nowIso }, $inc: { loginCount: 1 } }
    );
    return findUserById(userId);
  }
  const pool = await getPgPool();
  const { rows } = await pool.query(
    `UPDATE users SET last_login_at = $2, login_count = login_count + 1
     WHERE id = $1 RETURNING *`,
    [userId, nowIso]
  );
  return rows[0] || null;
}

async function saveOtp({ email, purpose, codeHash, ttlMinutes = 15 }) {
  const cleanEmail = String(email).trim().toLowerCase();
  const provider = requireProvider();
  const id = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000).toISOString();

  if (provider === "mongodb") {
    const db = await getMongoDb();
    await db.collection("email_otps").deleteMany({ email: cleanEmail, purpose });
    await db.collection("email_otps").insertOne({
      id,
      email: cleanEmail,
      purpose,
      codeHash,
      attempts: 0,
      expiresAt,
      createdAt: new Date().toISOString(),
    });
    return;
  }

  const pool = await getPgPool();
  await pool.query("DELETE FROM email_otps WHERE email = $1 AND purpose = $2", [cleanEmail, purpose]);
  await pool.query(
    "INSERT INTO email_otps (id, email, purpose, code_hash, attempts, expires_at) VALUES ($1, $2, $3, $4, 0, $5)",
    [id, cleanEmail, purpose, codeHash, expiresAt]
  );
}

async function verifyAndConsumeOtp({ email, purpose, codeHash }) {
  const cleanEmail = String(email).trim().toLowerCase();
  const provider = requireProvider();
  const now = Date.now();

  if (provider === "mongodb") {
    const db = await getMongoDb();
    const record = await db.collection("email_otps").findOne({ email: cleanEmail, purpose });
    if (!record) return { ok: false, error: "No active verification code found. Request a new code." };
    if (new Date(record.expiresAt).getTime() < now) {
      await db.collection("email_otps").deleteOne({ id: record.id });
      return { ok: false, error: "Verification code has expired. Request a new code." };
    }
    if ((record.attempts || 0) >= 5) {
      return { ok: false, error: "Too many failed attempts. Please request a new code." };
    }
    if (record.codeHash !== codeHash) {
      await db.collection("email_otps").updateOne({ id: record.id }, { $inc: { attempts: 1 } });
      return { ok: false, error: "Invalid verification code." };
    }
    await db.collection("email_otps").deleteOne({ id: record.id });
    return { ok: true };
  }

  const pool = await getPgPool();
  const { rows } = await pool.query(
    "SELECT * FROM email_otps WHERE email = $1 AND purpose = $2 LIMIT 1",
    [cleanEmail, purpose]
  );
  const record = rows[0];
  if (!record) return { ok: false, error: "No active verification code found. Request a new code." };
  if (new Date(record.expires_at).getTime() < now) {
    await pool.query("DELETE FROM email_otps WHERE id = $1", [record.id]);
    return { ok: false, error: "Verification code has expired. Request a new code." };
  }
  if (Number(record.attempts || 0) >= 5) {
    return { ok: false, error: "Too many failed attempts. Please request a new code." };
  }
  if (record.code_hash !== codeHash) {
    await pool.query("UPDATE email_otps SET attempts = attempts + 1 WHERE id = $1", [record.id]);
    return { ok: false, error: "Invalid verification code." };
  }
  await pool.query("DELETE FROM email_otps WHERE id = $1", [record.id]);
  return { ok: true };
}

async function listUsers({ query = "", verifiedFilter = "all", limit = 200 } = {}) {
  const provider = requireProvider();
  const cleanQ = String(query).trim().toLowerCase();
  const recentCutoffIso = new Date(Date.now() - 24 * 3600 * 1000).toISOString();

  if (provider === "mongodb") {
    const db = await getMongoDb();
    const col = db.collection("users");
    const filter = {};
    if (cleanQ) {
      const escaped = cleanQ.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { email: { $regex: escaped, $options: "i" } },
      ];
    }
    if (verifiedFilter === "verified") filter.emailVerified = true;
    if (verifiedFilter === "unverified") filter.emailVerified = false;

    const [docs, total, verified, recent24h] = await Promise.all([
      col.find(filter, { projection: { _id: 0, passwordHash: 0 } }).sort({ createdAt: -1 }).limit(limit).toArray(),
      col.countDocuments({}),
      col.countDocuments({ emailVerified: true }),
      col.countDocuments({ createdAt: { $gte: recentCutoffIso } }),
    ]);

    return {
      users: docs.map(normalizeUser),
      stats: { total, verified, unverified: Math.max(0, total - verified), recent24h },
    };
  }

  const pool = await getPgPool();
  const conditions = [];
  const params = [];
  if (cleanQ) {
    params.push(`%${cleanQ}%`);
    conditions.push(`(LOWER(name) LIKE $${params.length} OR LOWER(email) LIKE $${params.length})`);
  }
  if (verifiedFilter === "verified") conditions.push("email_verified = TRUE");
  if (verifiedFilter === "unverified") conditions.push("email_verified = FALSE");

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  params.push(limit);

  const [rowsRes, statsRes] = await Promise.all([
    pool.query(
      `SELECT id, name, email, role, email_verified, login_count, created_at, last_login_at
       FROM users ${whereClause} ORDER BY created_at DESC LIMIT $${params.length}`,
      params
    ),
    pool.query(
      `SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE email_verified = TRUE)::int AS verified,
        COUNT(*) FILTER (WHERE created_at >= $1)::int AS recent24h
       FROM users`,
      [recentCutoffIso]
    ),
  ]);

  const s = statsRes.rows[0] || { total: 0, verified: 0, recent24h: 0 };
  return {
    users: rowsRes.rows.map(normalizeUser),
    stats: { total: s.total, verified: s.verified, unverified: Math.max(0, s.total - s.verified), recent24h: s.recent24h },
  };
}

async function deleteUserById(userId) {
  const provider = requireProvider();
  if (provider === "mongodb") {
    const db = await getMongoDb();
    const res = await db.collection("users").deleteOne({ id: userId });
    return res.deletedCount > 0;
  }
  const pool = await getPgPool();
  const res = await pool.query("DELETE FROM users WHERE id = $1", [userId]);
  return res.rowCount > 0;
}

module.exports = {
  detectProvider,
  getDbInfo,
  normalizeUser,
  findUserByEmail,
  findUserById,
  createUser,
  markUserVerified,
  recordUserLogin,
  saveOtp,
  verifyAndConsumeOtp,
  listUsers,
  deleteUserById,
};
