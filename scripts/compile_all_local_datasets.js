const fs = require('fs');
const path = require('path');
const readline = require('readline');

const DATA_DIR = 'D:/KOLADILIP K/PI/app/frontend/public/data';
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const r4 = (v) => (v == null || isNaN(v) ? null : Math.round(v * 10000) / 10000);

function toTimeStr(epochSec, isDaily = false) {
  const iso = new Date(epochSec * 1000).toISOString();
  return isDaily ? iso.slice(0, 10) : iso.slice(0, 19).replace('T', ' ');
}

function parseEpoch(tStr) {
  let clean = tStr.replace(' UTC', '').replace('+00:00', '').replace('+0000', '').trim();
  if (!clean.includes('T')) clean = clean.replace(' ', 'T');
  if (!clean.endsWith('Z')) clean += 'Z';
  const ms = Date.parse(clean);
  return isNaN(ms) ? null : Math.floor(ms / 1000);
}

function parseCSV(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.trim().split('\n');
  const header = lines[0].split(',').map((s) => s.trim().toLowerCase());

  const timeIdx = header.findIndex((h) => h.includes('time') || h === 'date');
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
    const epoch = parseEpoch(parts[timeIdx]);
    const o = parseFloat(parts[openIdx]);
    const h = parseFloat(parts[highIdx]);
    const l = parseFloat(parts[lowIdx]);
    const c = parseFloat(parts[closeIdx]);
    const v = volIdx >= 0 ? parseFloat(parts[volIdx]) || 0 : 0;
    if (epoch == null || isNaN(o) || isNaN(h) || isNaN(l) || isNaN(c)) continue;
    rawRows.push({
      epoch,
      time: toTimeStr(epoch, false),
      open: o,
      high: h,
      low: l,
      close: c,
      volume: r4(v) || 0,
    });
  }
  return rawRows;
}

// Timestamp-bucket aggregation so 5m, 15m, 30m, 1H, 4H, 1D align to exact wall-clock boundaries
function aggregateByBucket(bars, bucketSeconds, isDaily = false) {
  const res = [];
  let curBucket = null;
  let open = 0,
    high = -Infinity,
    low = Infinity,
    close = 0,
    volume = 0;

  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    const bucket = Math.floor(b.epoch / bucketSeconds) * bucketSeconds;
    if (curBucket !== bucket) {
      if (curBucket !== null) {
        res.push({
          epoch: curBucket,
          time: toTimeStr(curBucket, isDaily),
          open,
          high,
          low,
          close,
          volume: r4(volume) || 0,
        });
      }
      curBucket = bucket;
      open = b.open;
      high = b.high;
      low = b.low;
      close = b.close;
      volume = b.volume || 0;
    } else {
      if (b.high > high) high = b.high;
      if (b.low < low) low = b.low;
      close = b.close;
      volume += b.volume || 0;
    }
  }
  if (curBucket !== null) {
    res.push({
      epoch: curBucket,
      time: toTimeStr(curBucket, isDaily),
      open,
      high,
      low,
      close,
      volume: r4(volume) || 0,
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
      ema[i] = r4(prev);
    }
    return ema;
  }
  const ema9 = calcEMA(9);
  const ema21 = calcEMA(21);
  const ema58 = calcEMA(58);

  const bb_basis = new Array(N).fill(null);
  const bb_u25 = new Array(N).fill(null);
  const bb_l25 = new Array(N).fill(null);
  const bb_u30 = new Array(N).fill(null);
  const bb_l30 = new Array(N).fill(null);

  for (let i = 19; i < N; i++) {
    let sum = 0;
    for (let j = i - 19; j <= i; j++) sum += bars[j].close;
    const mean = sum / 20;

    let varSum = 0;
    for (let j = i - 19; j <= i; j++) varSum += Math.pow(bars[j].close - mean, 2);
    const std = Math.sqrt(varSum / 20);

    bb_basis[i] = r4(mean);
    bb_u25[i] = r4(mean + 2.5 * std);
    bb_l25[i] = r4(mean - 2.5 * std);
    bb_u30[i] = r4(mean + 3.0 * std);
    bb_l30[i] = r4(mean - 3.0 * std);
  }

  const rsi = new Array(N).fill(null);
  let gainSum = 0,
    lossSum = 0;
  for (let i = 1; i <= 14 && i < N; i++) {
    const diff = bars[i].close - bars[i - 1].close;
    if (diff >= 0) gainSum += diff;
    else lossSum += Math.abs(diff);
  }
  let avgGain = gainSum / 14;
  let avgLoss = lossSum / 14;
  if (N > 14) {
    let rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
    rsi[14] = Math.round((100 - 100 / (1 + rs)) * 100) / 100;

    for (let i = 15; i < N; i++) {
      const diff = bars[i].close - bars[i - 1].close;
      const gain = diff >= 0 ? diff : 0;
      const loss = diff < 0 ? Math.abs(diff) : 0;
      avgGain = (avgGain * 13 + gain) / 14;
      avgLoss = (avgLoss * 13 + loss) / 14;
      rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
      const val = avgLoss === 0 ? 100 : 100 - 100 / (1 + rs);
      rsi[i] = Math.round(val * 100) / 100;
    }
  }

  const wpr = new Array(N).fill(null);
  for (let i = 13; i < N; i++) {
    let hh = -Infinity,
      ll = Infinity;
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
  if (N >= 14) atr[13] = r4(curAtr);
  for (let i = 14; i < N; i++) {
    curAtr = (curAtr * 13 + tr[i]) / 14;
    atr[i] = r4(curAtr);
  }

  const dailyMap = {};
  bars.forEach((b) => {
    const dateStr = b.time.slice(0, 10);
    if (!dailyMap[dateStr]) dailyMap[dateStr] = { high: -Infinity, low: Infinity, close: b.close };
    if (b.high > dailyMap[dateStr].high) dailyMap[dateStr].high = b.high;
    if (b.low < dailyMap[dateStr].low) dailyMap[dateStr].low = b.low;
    dailyMap[dateStr].close = b.close;
  });

  const dates = Object.keys(dailyMap).sort();
  const pivotsByDate = {};
  for (let d = 1; d < dates.length; d++) {
    const prev = dailyMap[dates[d - 1]];
    const H = prev.high;
    const L = prev.low;
    const C = prev.close;
    const range = H - L;
    const P = (H + L + C) / 3;

    pivotsByDate[dates[d]] = {
      p_c: r4(P),
      cr1: r4(2 * P - L),
      cs1: r4(2 * P - H),
      cr2: r4(P + range),
      cs2: r4(P - range),
      cr3: r4(H + 2 * (P - L)),
      cs3: r4(L - 2 * (H - P)),
      p_f: r4(P),
      fr1: r4(P + 0.382 * range),
      fs1: r4(P - 0.382 * range),
      fr2: r4(P + 0.618 * range),
      fs2: r4(P - 0.618 * range),
      fr3: r4(P + 1.0 * range),
      fs3: r4(P - 1.0 * range),
    };
  }

  const result = [];
  const startIdx = Math.max(0, N - limit);

  for (let i = startIdx; i < N; i++) {
    const b = bars[i];
    const dateStr = b.time.slice(0, 10);
    const p = pivotsByDate[dateStr] || (dates.length > 1 ? pivotsByDate[dates[dates.length - 1]] : {});

    const barAtr = atr[i] || b.high - b.low;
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
      volume: b.volume || 0,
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
      atr: r4(barAtr),
      brc,
      rel_rng,
      ...p,
    });
  }

  return result;
}

// Streaming bucket accumulator for large M1 CSVs (keeps memory tiny!)
class BucketAccumulator {
  constructor(bucketSeconds, maxKeep, isDaily = false) {
    this.bucketSeconds = bucketSeconds;
    this.maxKeep = maxKeep;
    this.isDaily = isDaily;
    this.bars = [];
    this.cur = null;
  }

  push(epoch, o, h, l, c, v) {
    const bucket = Math.floor(epoch / this.bucketSeconds) * this.bucketSeconds;
    if (!this.cur || this.cur.epoch !== bucket) {
      if (this.cur) {
        this.bars.push(this.cur);
        if (this.bars.length > this.maxKeep + 250) {
          this.bars.shift();
        }
      }
      this.cur = {
        epoch: bucket,
        time: toTimeStr(bucket, this.isDaily),
        open: o,
        high: h,
        low: l,
        close: c,
        volume: v,
      };
    } else {
      if (h > this.cur.high) this.cur.high = h;
      if (l < this.cur.low) this.cur.low = l;
      this.cur.close = c;
      this.cur.volume += v;
    }
  }

  finalize() {
    if (this.cur) {
      this.bars.push(this.cur);
      this.cur = null;
    }
    return this.bars.slice(-this.maxKeep).map((b) => ({
      ...b,
      volume: r4(b.volume) || 0,
    }));
  }
}

async function compileGoldAndSilverFromM1() {
  const m1File = 'D:/KOLADILIP K/Internship/Gold_Silver_M1_2Year_UTC_Asia_NY_MO_Labeled.csv';
  if (!fs.existsSync(m1File)) {
    console.warn('Gold_Silver_M1 CSV not found, skipping Silver & M1 Gold.');
    return;
  }

  console.log(`Streaming M1 Gold & Silver from ${m1File}...`);
  const createAccumulators = () => ({
    '1m': new BucketAccumulator(60, 1000, false),
    '5m': new BucketAccumulator(300, 1200, false),
    '15m': new BucketAccumulator(900, 1600, false),
    '30m': new BucketAccumulator(1800, 1400, false),
    '1H': new BucketAccumulator(3600, 1200, false),
    '4H': new BucketAccumulator(14400, 1000, false),
    '1D': new BucketAccumulator(86400, 900, true),
  });

  const acc = {
    XAUUSD: createAccumulators(),
    XAGUSD: createAccumulators(),
  };

  const rl = readline.createInterface({
    input: fs.createReadStream(m1File),
    crlfDelay: Infinity,
  });

  let isHeader = true;
  let rowCount = 0;
  for await (const line of rl) {
    if (isHeader) {
      isHeader = false;
      continue;
    }
    if (!line) continue;
    const p = line.split(',');
    const sym = p[4];
    if (sym !== 'XAUUSD' && sym !== 'XAGUSD') continue;
    const epoch = parseInt(p[0], 10);
    const o = parseFloat(p[8]);
    const h = parseFloat(p[9]);
    const l = parseFloat(p[10]);
    const c = parseFloat(p[11]);
    const v = parseFloat(p[16]) || 0;
    if (isNaN(epoch) || isNaN(o) || isNaN(h) || isNaN(l) || isNaN(c)) continue;

    const target = acc[sym];
    target['1m'].push(epoch, o, h, l, c, v);
    target['5m'].push(epoch, o, h, l, c, v);
    target['15m'].push(epoch, o, h, l, c, v);
    target['30m'].push(epoch, o, h, l, c, v);
    target['1H'].push(epoch, o, h, l, c, v);
    target['4H'].push(epoch, o, h, l, c, v);
    target['1D'].push(epoch, o, h, l, c, v);
    rowCount++;
  }
  console.log(`Processed ${rowCount} M1 Gold/Silver bars.`);

  // Prepend earlier 2023-10-16..2024-10-15 Daily Gold bars from XAUUSD_M15_3years.csv so Gold 1D spans full 3 years
  let extraXauDaily = [];
  const xau3yFile = 'D:/KOLADILIP K/Internship/XAUUSD_M15_3years.csv';
  if (fs.existsSync(xau3yFile)) {
    const xau15 = parseCSV(xau3yFile);
    const xau3yDaily = aggregateByBucket(xau15, 86400, true);
    extraXauDaily = xau3yDaily.filter((b) => b.time < '2024-10-16');
  }

  const writeSym = (symKey, outName, prependDaily = []) => {
    const a = acc[symKey];
    const bars1m = a['1m'].finalize();
    const bars5m = a['5m'].finalize();
    const bars15m = a['15m'].finalize();
    const bars30m = a['30m'].finalize();
    const bars1H = a['1H'].finalize();
    const bars4H = a['4H'].finalize();
    let bars1D = a['1D'].finalize();
    if (prependDaily.length > 0) {
      bars1D = [...prependDaily, ...bars1D];
    }

    const outObj = {
      '1m': computeIndicators(bars1m, 800),
      '5m': computeIndicators(bars5m, 1000),
      '15m': computeIndicators(bars15m, 1500),
      '30m': computeIndicators(bars30m, 1200),
      '1H': computeIndicators(bars1H, 1000),
      '4H': computeIndicators(bars4H, 800),
      '1D': computeIndicators(bars1D, 1000),
    };

    const outPath = path.join(DATA_DIR, outName);
    fs.writeFileSync(outPath, JSON.stringify(outObj), 'utf8');
    console.log(
      `Saved ${symKey} multi-timeframe dataset to ${outPath} (${(fs.statSync(outPath).size / 1024).toFixed(1)} KB)`
    );
  };

  writeSym('XAUUSD', 'xau_full_data.json', extraXauDaily);
  writeSym('XAGUSD', 'xag_full_data.json');
}

function compileCrypto15mDatasets() {
  const datasets = [
    { file: 'D:/KOLADILIP K/Internship/btc_15m.csv', out: 'btc_full_data.json', key: 'BTC/USD' },
    { file: 'D:/KOLADILIP K/Internship/eth_15m.csv', out: 'eth_full_data.json', key: 'ETH/USD' },
  ];

  datasets.forEach((d) => {
    if (fs.existsSync(d.file)) {
      console.log(`Loading all bars from ${d.file}...`);
      const all15m = parseCSV(d.file);
      console.log(`Loaded ${all15m.length} 15m bars. Computing multi-timeframe feeds...`);

      const bars30m = aggregateByBucket(all15m, 1800, false);
      const bars1H = aggregateByBucket(all15m, 3600, false);
      const bars4H = aggregateByBucket(all15m, 14400, false);
      const bars1D = aggregateByBucket(all15m, 86400, true);

      const outObj = {
        '15m': computeIndicators(all15m.slice(-2000), 1500),
        '30m': computeIndicators(bars30m.slice(-1600), 1200),
        '1H': computeIndicators(bars1H.slice(-1500), 1000),
        '4H': computeIndicators(bars4H.slice(-1200), 800),
        '1D': computeIndicators(bars1D.slice(-1200), 1000),
      };

      const outPath = path.join(DATA_DIR, d.out);
      fs.writeFileSync(outPath, JSON.stringify(outObj), 'utf8');
      console.log(
        `Saved ${d.key} multi-timeframe dataset to ${outPath} (${(fs.statSync(outPath).size / 1024).toFixed(1)} KB)`
      );
    }
  });
}

async function main() {
  await compileGoldAndSilverFromM1();
  compileCrypto15mDatasets();
  console.log('Complete multi-timeframe compilation done!');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
