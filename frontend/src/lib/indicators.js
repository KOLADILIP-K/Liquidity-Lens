/**
 * Technical & Quantitative Indicator Engine
 * Replicates exact NIFTY 50 methodology specifications:
 * - EMAs: 9, 21, 58 with slope & crossover signals
 * - Bollinger Bands: Basis SMA 20, StdDev 20, Upper/Lower 2.5σ and 3.0σ, Width, %B
 * - RSI: Wilder's 14-period exponential smoothed RSI with Overbought (>=70), Oversold (<=30)
 * - Williams %R: 14-period momentum exhaustion (-20 Overbought, -80 Oversold, Gap metric)
 * - ATR: Wilder's 14-period Average True Range
 * - BRC Engine: Big Range Candle (Range / ATR >= 1.5, Relative Range, Proximity %)
 * - Floor Classic & Fibonacci Daily Pivots
 * - Region Pivots: Classic, Fibonacci, Camarilla, Woodie, DeMark
 * - Distribution Metrics: Distribution Bar Flag, Body Count, Range Count
 */

export function calculateEMA(candles, period) {
  if (!candles || candles.length === 0) return [];
  const k = 2 / (period + 1);
  const ema = [];
  let prevEma = candles[0].close;
  
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i].close;
    if (i === 0) {
      prevEma = c;
    } else {
      prevEma = c * k + prevEma * (1 - k);
    }
    ema.push({
      time: candles[i].time,
      value: Math.round(prevEma * 100) / 100,
    });
  }
  return ema;
}

export function calculateBollingerBands(candles, period = 20, mult25 = 2.5, mult30 = 3.0) {
  if (!candles || candles.length < period) return { basis: [], u25: [], l25: [], u30: [], l30: [] };

  const basis = [];
  const u25 = [];
  const l25 = [];
  const u30 = [];
  const l30 = [];

  for (let i = 0; i < candles.length; i++) {
    const time = candles[i].time;
    if (i < period - 1) {
      continue;
    }
    let sum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      sum += candles[j].close;
    }
    const mean = sum / period;

    let varSum = 0;
    for (let j = i - period + 1; j <= i; j++) {
      varSum += Math.pow(candles[j].close - mean, 2);
    }
    const std = Math.sqrt(varSum / period);

    const bVal = Math.round(mean * 100) / 100;
    basis.push({ time, value: bVal });
    u25.push({ time, value: Math.round((mean + mult25 * std) * 100) / 100 });
    l25.push({ time, value: Math.round((mean - mult25 * std) * 100) / 100 });
    u30.push({ time, value: Math.round((mean + mult30 * std) * 100) / 100 });
    l30.push({ time, value: Math.round((mean - mult30 * std) * 100) / 100 });
  }

  return { basis, u25, l25, u30, l30 };
}

export function calculateRSI(candles, period = 14) {
  if (!candles || candles.length <= period) return [];
  const rsi = [];
  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    if (diff >= 0) gains += diff;
    else losses += Math.abs(diff);
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;

  let rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
  let val = 100 - (100 / (1 + rs));
  rsi.push({ time: candles[period].time, value: Math.round(val * 100) / 100 });

  for (let i = period + 1; i < candles.length; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    const gain = diff >= 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    val = avgLoss === 0 ? 100 : 100 - (100 / (1 + rs));
    rsi.push({ time: candles[i].time, value: Math.round(val * 100) / 100 });
  }

  return rsi;
}

export function calculateWilliamsR(candles, period = 14) {
  if (!candles || candles.length < period) return [];
  const wpr = [];

  for (let i = period - 1; i < candles.length; i++) {
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      if (candles[j].high > hh) hh = candles[j].high;
      if (candles[j].low < ll) ll = candles[j].low;
    }
    const c = candles[i].close;
    const val = hh === ll ? -50 : ((hh - c) / (hh - ll)) * -100;
    wpr.push({ time: candles[i].time, value: Math.round(val * 100) / 100 });
  }

  return wpr;
}

export function calculateATR(candles, period = 14) {
  if (!candles || candles.length < 2) return [];
  const tr = [candles[0].high - candles[0].low];
  for (let i = 1; i < candles.length; i++) {
    const h = candles[i].high;
    const l = candles[i].low;
    const cp = candles[i - 1].close;
    tr.push(Math.max(h - l, Math.abs(h - cp), Math.abs(l - cp)));
  }

  const atr = [];
  let sum = 0;
  for (let i = 0; i < Math.min(period, tr.length); i++) sum += tr[i];
  let curAtr = sum / period;
  if (candles.length >= period) {
    atr.push({ time: candles[period - 1].time, value: Math.round(curAtr * 100) / 100 });
  }

  for (let i = period; i < candles.length; i++) {
    curAtr = (curAtr * (period - 1) + tr[i]) / period;
    atr.push({ time: candles[i].time, value: Math.round(curAtr * 100) / 100 });
  }
  return atr;
}

/**
 * BRC Engine Classification
 * Relative_Range = Range / ATR14 >= 1.5
 */
export function classifyBRCCandles(candles, atrMap) {
  return candles.map((c) => {
    const range = c.high - c.low;
    const body = Math.abs(c.close - c.open);
    const atr = atrMap[c.time] || (range > 0 ? range : 10);
    const relRange = atr > 0 ? range / atr : 1;
    let type = "Normal";

    if (relRange >= 1.5) {
      if (body < range * 0.1) {
        type = "Neutral / Doji BRC (Grey)";
      } else if (c.close > c.open) {
        type = "Bullish BRC (Green)";
      } else {
        type = "Bearish BRC (Red)";
      }
    }
    return {
      ...c,
      range: Math.round(range * 100) / 100,
      body: Math.round(body * 100) / 100,
      atr: Math.round(atr * 100) / 100,
      relRange: Math.round(relRange * 100) / 100,
      brcType: type,
    };
  });
}

/**
 * Region Pivots Calculator
 * Computes Floor, Fibonacci, Camarilla, Woodie, and DeMark pivots for any selected range
 */
export function calculateRegionPivots(high, low, close, open = null) {
  const range = high - low;
  const H = high;
  const L = low;
  const C = close;
  const O = open !== null ? open : C;

  // 1. Classic Floor Pivots
  const classicP = (H + L + C) / 3;
  const classic = {
    P: classicP,
    R1: 2 * classicP - L,
    S1: 2 * classicP - H,
    R2: classicP + range,
    S2: classicP - range,
    R3: H + 2 * (classicP - L),
    S3: L - 2 * (H - classicP),
  };

  // 2. Fibonacci Pivots
  const fibP = classicP;
  const fibonacci = {
    P: fibP,
    R1: fibP + 0.382 * range,
    S1: fibP - 0.382 * range,
    R2: fibP + 0.618 * range,
    S2: fibP - 0.618 * range,
    R3: fibP + 1.000 * range,
    S3: fibP - 1.000 * range,
  };

  // 3. Camarilla Pivots
  const camarilla = {
    P: classicP,
    R1: C + range * (1.1 / 12),
    S1: C - range * (1.1 / 12),
    R2: C + range * (1.1 / 6),
    S2: C - range * (1.1 / 6),
    R3: C + range * (1.1 / 4),
    S3: C - range * (1.1 / 4),
    R4: C + range * (1.1 / 2),
    S4: C - range * (1.1 / 2),
  };

  // 4. Woodie Pivots
  const woodieP = (H + L + 2 * O) / 4;
  const woodie = {
    P: woodieP,
    R1: 2 * woodieP - L,
    S1: 2 * woodieP - H,
    R2: woodieP + range,
    S2: woodieP - range,
  };

  // 5. DeMark Pivots
  let demarkX;
  if (C < O) demarkX = H + 2 * L + C;
  else if (C > O) demarkX = 2 * H + L + C;
  else demarkX = H + L + 2 * C;
  const demarkP = demarkX / 4;
  const demark = {
    P: demarkP,
    R1: demarkX / 2 - L,
    S1: demarkX / 2 - H,
  };

  return {
    high,
    low,
    close,
    range,
    classic,
    fibonacci,
    camarilla,
    woodie,
    demark,
  };
}
