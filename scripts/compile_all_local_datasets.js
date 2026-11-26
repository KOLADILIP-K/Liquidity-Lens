const fs = require('fs');
const path = require('path');

const DATA_DIR = 'D:/KOLADILIP K/PI/app/frontend/public/data';
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function parseAllCSV(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.trim().split('\n');
  const header = lines[0].split(',').map(s => s.trim().toLowerCase());
  
  const timeIdx = header.findIndex(h => h.includes('time') || h === 'date');
  const openIdx = header.indexOf('open');
  const highIdx = header.indexOf('high');
  const lowIdx = header.indexOf('low');
  const closeIdx = header.indexOf('close');
  const volIdx = header.indexOf('volume');

  const rawRows = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const parts = line.split(',');
    const tStr = parts[timeIdx].replace('+00:00', '').replace('+0000', '').trim();
    const o = parseFloat(parts[openIdx]);
    const h = parseFloat(parts[highIdx]);
    const l = parseFloat(parts[lowIdx]);
    const c = parseFloat(parts[closeIdx]);
    const v = volIdx >= 0 ? parseFloat(parts[volIdx]) || 0 : 0;
    if (isNaN(o) || isNaN(h) || isNaN(l) || isNaN(c)) continue;
    rawRows.push({ time: tStr, open: o, high: h, low: l, close: c, volume: v });
  }

  return rawRows;
}

function resampleBars(bars15m, factor, isDaily = false) {
  const res = [];
  if (isDaily) {
    let curDate = null;
    let bucket = [];
    for (const b of bars15m) {
      const d = b.time.slice(0, 10);
      if (curDate !== d) {
        if (bucket.length > 0) {
          res.push({
            time: curDate,
            open: bucket[0].open,
            high: Math.max(...bucket.map(x => x.high)),
            low: Math.min(...bucket.map(x => x.low)),
            close: bucket[bucket.length - 1].close,
            volume: bucket.reduce((s, x) => s + x.volume, 0),
          });
        }
        curDate = d;
        bucket = [b];
      } else {
        bucket.push(b);
      }
    }
    if (bucket.length > 0) {
      res.push({
        time: curDate,
        open: bucket[0].open,
        high: Math.max(...bucket.map(x => x.high)),
        low: Math.min(...bucket.map(x => x.low)),
        close: bucket[bucket.length - 1].close,
        volume: bucket.reduce((s, x) => s + x.volume, 0),
      });
    }
    return res;
  }

  for (let i = 0; i < bars15m.length; i += factor) {
    const chunk = bars15m.slice(i, i + factor);
    if (chunk.length === 0) continue;
    res.push({
      time: chunk[0].time,
      open: chunk[0].open,
      high: Math.max(...chunk.map(x => x.high)),
      low: Math.min(...chunk.map(x => x.low)),
      close: chunk[chunk.length - 1].close,
      volume: chunk.reduce((s, x) => s + x.volume, 0),
    });
  }
  return res;
}

function computeIndicators(bars, limit = 1500) {
  const N = bars.length;
  if (N === 0) return [];

  function calcEMA(period) {
    const k = 2 / (period + 1);
    const ema = new Array(N);
    let prev = bars[0].close;
    for (let i = 0; i < N; i++) {
      if (i === 0) prev = bars[i].close;
      else prev = bars[i].close * k + prev * (1 - k);
      ema[i] = Math.round(prev * 100) / 100;
    }
    return ema;
  }
  const ema9 = calcEMA(9);
  const ema21 = calcEMA(21);
  const ema58 = calcEMA(58);

  const bb_basis = new Array(N);
  const bb_u25 = new Array(N);
  const bb_l25 = new Array(N);
  const bb_u30 = new Array(N);
  const bb_l30 = new Array(N);

  for (let i = 0; i < N; i++) {
    if (i < 19) {
      bb_basis[i] = null;
      bb_u25[i] = null;
      bb_l25[i] = null;
      bb_u30[i] = null;
      bb_l30[i] = null;
      continue;
    }
    let sum = 0;
    for (let j = i - 19; j <= i; j++) sum += bars[j].close;
    const mean = sum / 20;

    let varSum = 0;
    for (let j = i - 19; j <= i; j++) varSum += Math.pow(bars[j].close - mean, 2);
    const std = Math.sqrt(varSum / 20);

    bb_basis[i] = Math.round(mean * 100) / 100;
    bb_u25[i] = Math.round((mean + 2.5 * std) * 100) / 100;
    bb_l25[i] = Math.round((mean - 2.5 * std) * 100) / 100;
    bb_u30[i] = Math.round((mean + 3.0 * std) * 100) / 100;
    bb_l30[i] = Math.round((mean - 3.0 * std) * 100) / 100;
  }

  const rsi = new Array(N).fill(null);
  let gainSum = 0, lossSum = 0;
  for (let i = 1; i <= 14 && i < N; i++) {
    const diff = bars[i].close - bars[i - 1].close;
    if (diff >= 0) gainSum += diff;
    else lossSum += Math.abs(diff);
  }
  let avgGain = gainSum / 14;
  let avgLoss = lossSum / 14;
  if (N > 14) {
    let rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    rsi[14] = Math.round((100 - (100 / (1 + rs))) * 100) / 100;

    for (let i = 15; i < N; i++) {
      const diff = bars[i].close - bars[i - 1].close;
      const gain = diff >= 0 ? diff : 0;
      const loss = diff < 0 ? Math.abs(diff) : 0;
      avgGain = (avgGain * 13 + gain) / 14;
      avgLoss = (avgLoss * 13 + loss) / 14;
      rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
      const val = avgLoss === 0 ? 100 : 100 - (100 / (1 + rs));
      rsi[i] = Math.round(val * 100) / 100;
    }
  }

  const wpr = new Array(N).fill(null);
  for (let i = 13; i < N; i++) {
    let hh = -Infinity, ll = Infinity;
    for (let j = i - 13; j <= i; j++) {
      if (bars[j].high > hh) hh = bars[j].high;
      if (bars[j].low < ll) ll = bars[j].low;
    }
    const c = bars[i].close;
    const val = hh === ll ? -50 : ((hh - c) / (hh - ll)) * -100;
    wpr[i] = Math.round(val * 100) / 100;
  }

  const tr = new Array(N);
  tr[0] = bars[0].high - bars[0].low;
  for (let i = 1; i < N; i++) {
    const h = bars[i].high;
    const l = bars[i].low;
    const cp = bars[i - 1].close;
    tr[i] = Math.max(h - l, Math.abs(h - cp), Math.abs(l - cp));
  }
  const atr = new Array(N).fill(null);
  let trSum = 0;
  for (let i = 0; i < 14 && i < N; i++) trSum += tr[i];
  let curAtr = trSum / 14;
  if (N >= 14) atr[13] = Math.round(curAtr * 100) / 100;
  for (let i = 14; i < N; i++) {
    curAtr = (curAtr * 13 + tr[i]) / 14;
    atr[i] = Math.round(curAtr * 100) / 100;
  }

  const dailyMap = {};
  bars.forEach((b, idx) => {
    const dateStr = b.time.slice(0, 10);
    if (!dailyMap[dateStr]) dailyMap[dateStr] = { high: -Infinity, low: Infinity, close: b.close, bars: [] };
    if (b.high > dailyMap[dateStr].high) dailyMap[dateStr].high = b.high;
    if (b.low < dailyMap[dateStr].low) dailyMap[dateStr].low = b.low;
    dailyMap[dateStr].close = b.close;
    dailyMap[dateStr].bars.push(idx);
  });

  const dates = Object.keys(dailyMap).sort();
  const pivotsByDate = {};
  for (let d = 1; d < dates.length; d++) {
    const prevDate = dates[d - 1];
    const prev = dailyMap[prevDate];
    const H = prev.high;
    const L = prev.low;
    const C = prev.close;
    const range = H - L;
    const P = (H + L + C) / 3;

    // Classic Floor
    const cr1 = 2 * P - L;
    const cs1 = 2 * P - H;
    const cr2 = P + range;
    const cs2 = P - range;
    const cr3 = H + 2 * (P - L);
    const cs3 = L - 2 * (H - P);

    // Fibonacci
    const fr1 = P + 0.382 * range;
    const fs1 = P - 0.382 * range;
    const fr2 = P + 0.618 * range;
    const fs2 = P - 0.618 * range;
    const fr3 = P + 1.0 * range;
    const fs3 = P - 1.0 * range;

    pivotsByDate[dates[d]] = {
      p_c: Math.round(P * 100) / 100,
      cr1: Math.round(cr1 * 100) / 100,
      cs1: Math.round(cs1 * 100) / 100,
      cr2: Math.round(cr2 * 100) / 100,
      cs2: Math.round(cs2 * 100) / 100,
      cr3: Math.round(cr3 * 100) / 100,
      cs3: Math.round(cs3 * 100) / 100,
      p_f: Math.round(P * 100) / 100,
      fr1: Math.round(fr1 * 100) / 100,
      fs1: Math.round(fs1 * 100) / 100,
      fr2: Math.round(fr2 * 100) / 100,
      fs2: Math.round(fs2 * 100) / 100,
      fr3: Math.round(fr3 * 100) / 100,
      fs3: Math.round(fs3 * 100) / 100,
    };
  }

  const result = [];
  const startIdx = Math.max(0, N - limit);

  for (let i = startIdx; i < N; i++) {
    const b = bars[i];
    const dateStr = b.time.slice(0, 10);
    const p = pivotsByDate[dateStr] || (dates.length > 1 ? pivotsByDate[dates[dates.length - 1]] : {});

    const barAtr = atr[i] || (b.high - b.low);
    const range = b.high - b.low;
    const body = Math.abs(b.close - b.open);
    const rel_rng = barAtr > 0 ? Math.round((range / barAtr) * 100) / 100 : 1;

    let brc = 'Normal';
    if (rel_rng >= 1.5) {
      if (body < range * 0.1) brc = 'Neutral / Doji BRC (Grey)';
      else if (b.close > b.open) brc = 'Bullish BRC (Green)';
      else brc = 'Bearish BRC (Red)';
    }

    result.push({
      time: b.time,
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
      volume: b.volume,
      ema9: ema9[i],
      ema21: ema21[i],
      ema58: ema58[i],
      bb_basis: bb_basis[i],
      bb_u25: bb_u25[i],
      bb_l25: bb_l25[i],
      bb_u30: bb_u30[i],
      bb_l30: bb_l30[i],
      rsi: rsi[i],
      wpr: wpr[i],
      atr: barAtr ? Math.round(barAtr * 100) / 100 : null,
      brc,
      rel_rng,
      ...p
    });
  }

  return result;
}

const datasets = [
  { file: 'D:/KOLADILIP K/Internship/btc_15m.csv', out: 'btc_full_data.json', key: 'BTC/USD' },
  { file: 'D:/KOLADILIP K/Internship/eth_15m.csv', out: 'eth_full_data.json', key: 'ETH/USD' },
  { file: 'D:/KOLADILIP K/Internship/XAUUSD_M15_3years.csv', out: 'xau_full_data.json', key: 'XAU/USD' },
];

datasets.forEach(d => {
  if (fs.existsSync(d.file)) {
    console.log(`Loading all bars from ${d.file}...`);
    const all15m = parseAllCSV(d.file);
    console.log(`Loaded ${all15m.length} 15m bars. Computing multi-timeframe feeds...`);

    const bars1H = resampleBars(all15m, 4);
    const bars4H = resampleBars(all15m, 16);
    const bars1D = resampleBars(all15m, 0, true);

    const outObj = {
      '15m': computeIndicators(all15m.slice(-2000), 1500),
      '1H': computeIndicators(bars1H.slice(-1500), 1000),
      '4H': computeIndicators(bars4H.slice(-1200), 800),
      '1D': computeIndicators(bars1D.slice(-1000), 800),
    };

    const outPath = path.join(DATA_DIR, d.out);
    fs.writeFileSync(outPath, JSON.stringify(outObj), 'utf8');
    console.log(`Saved multi-timeframe dataset to ${outPath} (${(fs.statSync(outPath).size / 1024).toFixed(1)} KB)`);
  }
});

console.log('Complete multi-timeframe compilation done!');
