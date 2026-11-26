// On-demand registry refresh & validation for LiquidityLens.
// Run: node scripts/refresh-registry.mjs
//
// Phase 1 (now): validates registry integrity (counts, duplicates, required
// fields, reference prices) and writes a constituent snapshot.
// Phase 2+: swap the placeholder checks for live provider calls — CoinGecko
// market-cap re-ranking for crypto, Nifty 100 / S&P 100 constituent diffs for
// equities — adding new members and retiring removed ones without breaking
// existing symbol references. The record shape is stable either way.

import { writeFileSync } from "node:fs";
import { INSTRUMENTS } from "../frontend/src/data/registry.js";

const EXPECTED = { forex: 10, crypto: 50, india: 100, us: 100 };
const REQUIRED = ["symbol", "name", "category", "exchange", "provider", "status"];

const errors = [];
const seen = new Set();
for (const i of INSTRUMENTS) {
  if (seen.has(i.symbol)) errors.push(`duplicate symbol: ${i.symbol}`);
  seen.add(i.symbol);
  for (const f of REQUIRED) if (!i[f]) errors.push(`${i.symbol}: missing ${f}`);
  if (typeof i.price !== "number" || i.price <= 0) errors.push(`${i.symbol}: invalid reference price`);
  if (!Array.isArray(i.timeframes) || i.timeframes.length === 0) errors.push(`${i.symbol}: no timeframes`);
}

const counts = {};
for (const i of INSTRUMENTS) counts[i.category] = (counts[i.category] || 0) + 1;
for (const [cat, n] of Object.entries(EXPECTED)) {
  if (counts[cat] !== n) errors.push(`${cat}: expected ${n}, got ${counts[cat] || 0}`);
}

const snapshot = {
  generatedAt: new Date().toISOString(),
  total: INSTRUMENTS.length,
  counts,
  providers: [...new Set(INSTRUMENTS.map((i) => i.provider))],
  symbols: INSTRUMENTS.map((i) => i.symbol),
};
writeFileSync(new URL("./registry-snapshot.json", import.meta.url), JSON.stringify(snapshot, null, 2));

if (errors.length) {
  console.error(`REGISTRY ERRORS (${errors.length}):\n` + errors.join("\n"));
  process.exit(1);
}
console.log(`Registry OK — ${INSTRUMENTS.length} instruments`, counts);
console.log("Snapshot written to scripts/registry-snapshot.json");
