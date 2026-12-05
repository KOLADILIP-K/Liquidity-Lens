// SIMULATED market engine — deterministic candle generation + liquidity-zone
// detection shared by the /liquidity-zones terminal and the Modules preview.
// Reference prices come from the central registry (src/data/registry.js).
// Phase 2 swaps the candle source for live market-data APIs; consumers keep
// the same data shape either way.

import { instrumentBySymbol, decimalsFor } from "@/data/registry";

const TF_SECONDS = {
  "1m": 60,
  "5m": 300,
  "15m": 900,
  "30m": 1800,
  "1H": 3600,
  "4H": 14400,
  "1D": 86400,
};

export const TIMEFRAMES = Object.keys(TF_SECONDS);

export { decimalsFor };

export const formatPrice = (symbol, price) => {
  const d = decimalsFor(symbol);
  return price.toLocaleString("en-US", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
};

export const formatTime = (timeVal) => {
  if (!timeVal) return "--:--";
  if (typeof timeVal === "string") {
    if (timeVal.includes(" ")) {
      return timeVal.split(" ")[1]?.slice(0, 5) || timeVal;
    }
    if (timeVal.includes("T")) {
      return timeVal.split("T")[1]?.slice(0, 5) || timeVal;
    }
    if (timeVal.length === 10 && timeVal.includes("-")) {
      return timeVal;
    }
    const num = Number(timeVal);
    if (!isNaN(num)) timeVal = num;
  }
  if (typeof timeVal === "number") {
    const ms = timeVal > 1e11 ? timeVal : timeVal * 1000;
    const d = new Date(ms);
    if (isNaN(d.getTime())) return "--:--";
    return `${d.toISOString().slice(11, 16)} UTC`;
  }
  try {
    const d = new Date(timeVal);
    if (isNaN(d.getTime())) return "--:--";
    return `${d.toISOString().slice(11, 16)} UTC`;
  } catch {
    return "--:--";
  }
};

const hashSeed = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const mulberry32 = (a) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const generateCandles = (symbol, tf) => {
  const step = TF_SECONDS[tf] ?? 900;
  const rand = mulberry32(hashSeed(`${symbol}|${tf}`));
  const base = instrumentBySymbol[symbol]?.price ?? 100;
  const count = 240;
  const endTime = Math.floor(Date.now() / 1000 / step) * step;
  const startTime = endTime - (count - 1) * step;
  const vol = base * 0.0011 * Math.sqrt(step / 900);

  let price = base * (0.965 + rand() * 0.07);
  let drift = 0;
  const candles = [];
  for (let i = 0; i < count; i++) {
    if (i % 32 === 0) drift = (rand() - 0.5) * 2;
    const open = price;
    const pull = (base - price) * 0.004;
    const close = open + drift * vol * 0.9 + (rand() - 0.5) * 2 * vol + pull;
    const high = Math.max(open, close) + rand() * vol * 1.4;
    const low = Math.min(open, close) - rand() * vol * 1.4;
    candles.push({
      time: startTime + i * step,
      open: +open.toFixed(6),
      high: +high.toFixed(6),
      low: +low.toFixed(6),
      close: +close.toFixed(6),
    });
    price = close;
  }
  // converge smoothly to the base price so the series ends where the
  // registry says it should, without a jump candle
  const scale = base / price;
  for (let i = 0; i < count; i++) {
    const f = 1 + (scale - 1) * Math.pow(i / (count - 1), 1.6);
    const c = candles[i];
    c.open = +(c.open * f).toFixed(6);
    c.high = +(c.high * f).toFixed(6);
    c.low = +(c.low * f).toFixed(6);
    c.close = +(c.close * f).toFixed(6);
  }
  return { candles, lastPrice: base };
};

export const detectLiquidity = (candles) => {
  if (!candles || candles.length === 0) {
    return {
      zones: [],
      sweeps: [],
      stats: { total: 0, swept: 0, building: 0, untouched: 0, bsl: 0, ssl: 0 },
    };
  }
  const startOffset = Math.max(0, candles.length - 4000);
  const slice = startOffset > 0 ? candles.slice(startOffset) : candles;
  const k = 3;
  const tol = 0.0012;
  const current = slice[slice.length - 1].close;

  const swingsHigh = [];
  const swingsLow = [];
  for (let i = k; i < slice.length - k; i++) {
    let isHigh = true;
    let isLow = true;
    for (let j = i - k; j <= i + k; j++) {
      if (slice[j].high > slice[i].high) isHigh = false;
      if (slice[j].low < slice[i].low) isLow = false;
    }
    if (isHigh) swingsHigh.push({ i, price: slice[i].high });
    if (isLow) swingsLow.push({ i, price: slice[i].low });
  }

  const cluster = (swings) => {
    const groups = [];
    swings.forEach((s) => {
      const g = groups.find((g) => Math.abs(g.price - s.price) / s.price < tol);
      if (g) {
        g.touches += 1;
        g.price = (g.price * (g.touches - 1) + s.price) / g.touches;
        g.lastIdx = Math.max(g.lastIdx, s.i);
        g.firstIdx = Math.min(g.firstIdx, s.i);
      } else {
        groups.push({ price: s.price, touches: 1, firstIdx: s.i, lastIdx: s.i });
      }
    });
    return groups;
  };

  const zones = [];
  const build = (groups, side) => {
    groups.forEach((g) => {
      const band = Math.max(g.price * 0.002, g.price * 0.0005);
      const zone = {
        id: `${side}-${g.firstIdx + startOffset}-${Math.round(g.price * 10)}`,
        side,
        price: g.price,
        low: g.price - band,
        high: g.price + band,
        touches: g.touches,
        firstIdx: g.firstIdx + startOffset,
        lastIdx: g.lastIdx + startOffset,
        startTime: slice[g.firstIdx].time,
        endTime: slice[slice.length - 1].time,
        status: null,
        sweptTime: null,
      };
      for (let i = g.lastIdx + 1; i < slice.length; i++) {
        const c = slice[i];
        if (side === "BSL" && c.high > g.price * (1 + tol * 0.5) && c.close < g.price) {
          zone.status = "Swept";
          zone.sweptTime = c.time;
          break;
        }
        if (side === "SSL" && c.low < g.price * (1 - tol * 0.5) && c.close > g.price) {
          zone.status = "Swept";
          zone.sweptTime = c.time;
          break;
        }
      }
      if (!zone.status) {
        const dist = Math.abs(current - g.price) / current;
        zone.status = dist < 0.008 ? "Building" : "Untouched";
      }
      const recency = 1 - (slice.length - g.lastIdx) / slice.length;
      const proximity = 1 - Math.min(Math.abs(current - g.price) / current / 0.05, 1);
      zone.strength = Math.round(
        Math.min(
          100,
          Math.min(g.touches * 25, 50) + recency * 25 + proximity * 25 + (zone.status === "Swept" ? 10 : 0)
        )
      );
      zones.push(zone);
    });
  };

  build(cluster(swingsHigh), "BSL");
  build(cluster(swingsLow), "SSL");

  // Keep all prominent zones across price levels (prioritizing high touches, building, and proximity)
  const bsl = zones
    .filter((z) => z.side === "BSL")
    .sort((a, b) => b.strength - a.strength)
    .slice(0, 10);
  const ssl = zones
    .filter((z) => z.side === "SSL")
    .sort((a, b) => b.strength - a.strength)
    .slice(0, 10);
  const kept = [...bsl, ...ssl];

  const sweeps = kept
    .filter((z) => z.status === "Swept")
    .map((z) => ({ time: z.sweptTime, side: z.side, price: z.price, zoneId: z.id }))
    .sort((a, b) => (typeof a.time === "number" ? a.time - b.time : String(a.time).localeCompare(String(b.time))));

  const stats = {
    total: kept.length,
    swept: kept.filter((z) => z.status === "Swept").length,
    building: kept.filter((z) => z.status === "Building").length,
    untouched: kept.filter((z) => z.status === "Untouched").length,
    bsl: bsl.length,
    ssl: ssl.length,
  };

  return { zones: kept, sweeps, stats };
};

export const generateMarket = (symbol, tf) => {
  const { candles, lastPrice } = generateCandles(symbol, tf);
  const { zones, sweeps, stats } = detectLiquidity(candles);
  return { symbol, timeframe: tf, candles, lastPrice, zones, sweeps, stats };
};
