// CENTRAL INSTRUMENT REGISTRY — single source of truth for every module.
// 260 selector instruments: 10 forex + 50 crypto + 100 Indian stocks + 100 US
// stocks, plus auxiliary commodities and indices used by the landing page.
// Refresh/validation: scripts/refresh-registry.mjs (on-demand this phase).

const TF_ALL = ["1m", "5m", "15m", "30m", "1H", "4H", "1D"];

const record = (symbol, name, category, exchange, price, provider, realtime = true) => ({
  symbol,
  name,
  category,
  exchange,
  price, // simulated reference price — feeds the engine and ticker formatting
  base: symbol.includes("/") ? symbol.split("/")[0] : symbol,
  quote: symbol.includes("/") ? symbol.split("/")[1] : category === "india" ? "INR" : "USD",
  timeframes: TF_ALL,
  provider,
  ohlc: true,
  realtime,
  status: "active",
});

// [symbol, name, referencePrice]
const FOREX = [
  ["EUR/USD", "Euro / US Dollar", 1.0842],
  ["GBP/USD", "British Pound / US Dollar", 1.2694],
  ["USD/JPY", "US Dollar / Japanese Yen", 154.82],
  ["USD/CHF", "US Dollar / Swiss Franc", 0.8891],
  ["USD/CAD", "US Dollar / Canadian Dollar", 1.3945],
  ["AUD/USD", "Australian Dollar / US Dollar", 0.6512],
  ["NZD/USD", "New Zealand Dollar / US Dollar", 0.5945],
  ["EUR/GBP", "Euro / British Pound", 0.8542],
  ["EUR/JPY", "Euro / Japanese Yen", 167.86],
  ["GBP/JPY", "British Pound / Japanese Yen", 196.52],
];

// 50 crypto majors — stablecoins, wrapped tokens and duplicates excluded
const CRYPTO = [
  ["BTC/USD", "Bitcoin", 83623.6],
  ["ETH/USD", "Ethereum", 2421.6],
  ["BNB/USD", "BNB", 645.2],
  ["SOL/USD", "Solana", 145.35],
  ["XRP/USD", "XRP", 0.6245],
  ["DOGE/USD", "Dogecoin", 0.1582],
  ["ADA/USD", "Cardano", 0.4521],
  ["TRX/USD", "TRON", 0.1628],
  ["AVAX/USD", "Avalanche", 36.42],
  ["LINK/USD", "Chainlink", 14.85],
  ["TON/USD", "Toncoin", 5.42],
  ["BCH/USD", "Bitcoin Cash", 452.3],
  ["DOT/USD", "Polkadot", 6.85],
  ["LTC/USD", "Litecoin", 84.6],
  ["SUI/USD", "Sui", 3.42],
  ["HBAR/USD", "Hedera", 0.1128],
  ["XLM/USD", "Stellar", 0.1245],
  ["SHIB/USD", "Shiba Inu", 0.0000245],
  ["UNI/USD", "Uniswap", 9.85],
  ["AAVE/USD", "Aave", 142.6],
  ["NEAR/USD", "Near Protocol", 5.85],
  ["APT/USD", "Aptos", 8.95],
  ["ICP/USD", "Internet Computer", 12.45],
  ["PEPE/USD", "Pepe", 0.0000112],
  ["FIL/USD", "Filecoin", 4.85],
  ["ATOM/USD", "Cosmos", 8.42],
  ["ARB/USD", "Arbitrum", 0.85],
  ["OP/USD", "Optimism", 1.92],
  ["INJ/USD", "Injective", 24.5],
  ["RNDR/USD", "Render", 7.85],
  ["MKR/USD", "Maker", 2450.0],
  ["IMX/USD", "Immutable", 1.45],
  ["STX/USD", "Stacks", 1.85],
  ["CRO/USD", "Cronos", 0.0925],
  ["VET/USD", "VeChain", 0.0285],
  ["FTM/USD", "Fantom", 0.72],
  ["ALGO/USD", "Algorand", 0.18],
  ["GRT/USD", "The Graph", 0.285],
  ["SAND/USD", "The Sandbox", 0.42],
  ["MANA/USD", "Decentraland", 0.385],
  ["AXS/USD", "Axie Infinity", 6.25],
  ["THETA/USD", "Theta Network", 1.92],
  ["EGLD/USD", "MultiversX", 38.5],
  ["XTZ/USD", "Tezos", 0.92],
  ["EOS/USD", "EOS", 0.78],
  ["KAVA/USD", "Kava", 0.52],
  ["APE/USD", "ApeCoin", 1.15],
  ["CHZ/USD", "Chiliz", 0.085],
  ["COMP/USD", "Compound", 52.4],
  ["SNX/USD", "Synthetix", 1.85],
];

// 100 NSE leaders (Nifty 100-referenced)
const INDIA = [
  ["RELIANCE", "Reliance Industries", 2912.4],
  ["TCS", "Tata Consultancy Services", 4105.25],
  ["HDFCBANK", "HDFC Bank", 1642.8],
  ["ICICIBANK", "ICICI Bank", 1092.15],
  ["INFY", "Infosys", 1562.4],
  ["HINDUNILVR", "Hindustan Unilever", 2452.1],
  ["ITC", "ITC Ltd", 462.35],
  ["SBIN", "State Bank of India", 782.5],
  ["BHARTIARTL", "Bharti Airtel", 1245.6],
  ["KOTAKBANK", "Kotak Mahindra Bank", 1785.3],
  ["LT", "Larsen & Toubro", 3542.75],
  ["AXISBANK", "Axis Bank", 1142.9],
  ["ASIANPAINT", "Asian Paints", 2985.4],
  ["MARUTI", "Maruti Suzuki", 12452.0],
  ["SUNPHARMA", "Sun Pharmaceutical", 1542.65],
  ["TITAN", "Titan Company", 3385.2],
  ["ULTRACEMCO", "UltraTech Cement", 10852.0],
  ["BAJFINANCE", "Bajaj Finance", 6852.3],
  ["NESTLEIND", "Nestle India", 2485.5],
  ["WIPRO", "Wipro", 485.6],
  ["M&M", "Mahindra & Mahindra", 2842.15],
  ["NTPC", "NTPC Ltd", 362.4],
  ["HCLTECH", "HCL Technologies", 1452.8],
  ["POWERGRID", "Power Grid Corp", 295.75],
  ["TATAMOTORS", "Tata Motors", 952.3],
  ["TATASTEEL", "Tata Steel", 165.85],
  ["ADANIENT", "Adani Enterprises", 3052.4],
  ["ADANIPORTS", "Adani Ports & SEZ", 1342.75],
  ["COALINDIA", "Coal India", 472.6],
  ["HDFCLIFE", "HDFC Life Insurance", 642.3],
  ["BAJAJAUTO", "Bajaj Auto", 8952.0],
  ["INDUSINDBK", "IndusInd Bank", 1452.2],
  ["HINDZINC", "Hindustan Zinc", 512.4],
  ["JSWSTEEL", "JSW Steel", 912.65],
  ["TECHM", "Tech Mahindra", 1612.3],
  ["ONGC", "Oil & Natural Gas Corp", 272.45],
  ["GRASIM", "Grasim Industries", 2452.6],
  ["SBILIFE", "SBI Life Insurance", 1512.8],
  ["DRREDDY", "Dr Reddy's Laboratories", 6252.4],
  ["CIPLA", "Cipla", 1492.35],
  ["EICHERMOT", "Eicher Motors", 4852.0],
  ["BRITANNIA", "Britannia Industries", 5152.6],
  ["BPCL", "Bharat Petroleum", 612.3],
  ["HEROMOTOCO", "Hero MotoCorp", 5452.8],
  ["DIVISLAB", "Divi's Laboratories", 5452.15],
  ["APOLLOHOSP", "Apollo Hospitals", 6452.4],
  ["TATACONSUM", "Tata Consumer Products", 1092.75],
  ["UPL", "UPL Ltd", 552.3],
  ["BAJAJFINSV", "Bajaj Finserv", 1612.85],
  ["HINDALCO", "Hindalco Industries", 652.4],
  ["PIDILITIND", "Pidilite Industries", 3052.2],
  ["VEDL", "Vedanta", 452.65],
  ["HAVELLS", "Havells India", 1652.8],
  ["DABUR", "Dabur India", 612.45],
  ["BANKBARODA", "Bank of Baroda", 252.3],
  ["GAIL", "GAIL India", 212.85],
  ["ICICIPRULI", "ICICI Prudential Life", 652.4],
  ["INDIGO", "InterGlobe Aviation", 4252.6],
  ["MOTHERSON", "Samvardhana Motherson", 192.75],
  ["TVSMOTOR", "TVS Motor Company", 2452.3],
  ["LUPIN", "Lupin", 1652.85],
  ["PNB", "Punjab National Bank", 122.4],
  ["MUTHOOTFIN", "Muthoot Finance", 1852.6],
  ["AUROPHARMA", "Aurobindo Pharma", 1252.35],
  ["BOSCHLTD", "Bosch Ltd", 28520.0],
  ["AMBUJACEM", "Ambuja Cements", 652.8],
  ["COLPAL", "Colgate-Palmolive India", 2952.4],
  ["MARICO", "Marico", 612.65],
  ["SIEMENS", "Siemens India", 6852.3],
  ["DLF", "DLF Ltd", 852.45],
  ["ZOMATO", "Zomato", 262.8],
  ["PAYTM", "One 97 Communications", 452.3],
  ["NYKAA", "FSN E-Commerce Ventures", 182.65],
  ["IRCTC", "IRCTC", 952.4],
  ["TORNTPHARM", "Torrent Pharmaceuticals", 2652.8],
  ["ABB", "ABB India", 7252.4],
  ["ADANIGREEN", "Adani Green Energy", 1852.65],
  ["ADANIPOWER", "Adani Power", 552.3],
  ["ATGL", "Adani Total Gas", 912.85],
  ["BHEL", "Bharat Heavy Electricals", 252.4],
  ["BEL", "Bharat Electronics", 282.65],
  ["CANBK", "Canara Bank", 112.8],
  ["CHOLAFIN", "Cholamandalam Investment", 1252.4],
  ["CUMMINSIND", "Cummins India", 3652.65],
  ["DMART", "Avenue Supermarts", 3852.3],
  ["GODREJCP", "Godrej Consumer Products", 1252.85],
  ["ICICIGI", "ICICI Lombard", 1852.4],
  ["IDBI", "IDBI Bank", 92.65],
  ["JIOFIN", "Jio Financial Services", 342.8],
  ["LODHA", "Macrotech Developers", 1252.4],
  ["LTTS", "L&T Technology Services", 5452.65],
  ["MANKIND", "Mankind Pharma", 2152.3],
  ["NAUKRI", "Info Edge India", 6452.85],
  ["PERSISTENT", "Persistent Systems", 4252.4],
  ["PIIND", "PI Industries", 3852.65],
  ["POLYCAB", "Polycab India", 6252.3],
  ["RECLTD", "REC Ltd", 512.85],
  ["PFC", "Power Finance Corp", 452.4],
  ["SHRIRAMFIN", "Shriram Finance", 2852.65],
  ["TATAPOWER", "Tata Power", 412.8],
];

// 100 US leaders (S&P 100-referenced) — [symbol, name, exchange, price]
const US = [
  ["AAPL", "Apple Inc.", "NASDAQ", 232.1],
  ["MSFT", "Microsoft Corp.", "NASDAQ", 428.55],
  ["NVDA", "NVIDIA Corp.", "NASDAQ", 131.25],
  ["GOOGL", "Alphabet Inc. Class A", "NASDAQ", 178.9],
  ["AMZN", "Amazon.com Inc.", "NASDAQ", 197.12],
  ["META", "Meta Platforms", "NASDAQ", 585.4],
  ["TSLA", "Tesla Inc.", "NASDAQ", 248.98],
  ["NFLX", "Netflix Inc.", "NASDAQ", 685.2],
  ["AMD", "Advanced Micro Devices", "NASDAQ", 152.4],
  ["AVGO", "Broadcom Inc.", "NASDAQ", 172.85],
  ["COST", "Costco Wholesale", "NASDAQ", 885.3],
  ["ORCL", "Oracle Corp.", "NYSE", 142.6],
  ["CRM", "Salesforce Inc.", "NYSE", 285.4],
  ["CSCO", "Cisco Systems", "NASDAQ", 52.85],
  ["INTC", "Intel Corp.", "NASDAQ", 24.35],
  ["QCOM", "Qualcomm Inc.", "NASDAQ", 172.6],
  ["AMGN", "Amgen Inc.", "NASDAQ", 285.4],
  ["ADBE", "Adobe Inc.", "NASDAQ", 552.8],
  ["BKNG", "Booking Holdings", "NASDAQ", 3850.0],
  ["ISRG", "Intuitive Surgical", "NASDAQ", 425.6],
  ["MDLZ", "Mondelez International", "NASDAQ", 68.9],
  ["ADI", "Analog Devices", "NASDAQ", 225.4],
  ["VRTX", "Vertex Pharmaceuticals", "NASDAQ", 452.8],
  ["REGN", "Regeneron Pharmaceuticals", "NASDAQ", 985.2],
  ["LRCX", "Lam Research", "NASDAQ", 72.85],
  ["PYPL", "PayPal Holdings", "NASDAQ", 68.4],
  ["MU", "Micron Technology", "NASDAQ", 98.6],
  ["NOW", "ServiceNow Inc.", "NYSE", 885.2],
  ["PANW", "Palo Alto Networks", "NASDAQ", 342.8],
  ["SBUX", "Starbucks Corp.", "NASDAQ", 98.4],
  ["KHC", "Kraft Heinz", "NASDAQ", 35.2],
  ["TMO", "Thermo Fisher Scientific", "NYSE", 585.6],
  ["ACN", "Accenture", "NYSE", 342.4],
  ["ADP", "Automatic Data Processing", "NASDAQ", 285.8],
  ["TXN", "Texas Instruments", "NASDAQ", 198.4],
  ["INTU", "Intuit Inc.", "NASDAQ", 625.4],
  ["AMAT", "Applied Materials", "NASDAQ", 172.8],
  ["GILD", "Gilead Sciences", "NASDAQ", 72.6],
  ["SYK", "Stryker Corp.", "NYSE", 342.4],
  ["ZTS", "Zoetis Inc.", "NYSE", 182.8],
  ["CME", "CME Group", "NASDAQ", 212.4],
  ["ICE", "Intercontinental Exchange", "NYSE", 152.6],
  ["ABNB", "Airbnb Inc.", "NASDAQ", 142.8],
  ["DDOG", "Datadog Inc.", "NASDAQ", 128.4],
  ["TEAM", "Atlassian Corp.", "NASDAQ", 228.6],
  ["BRK-B", "Berkshire Hathaway B", "NYSE", 452.8],
  ["JPM", "JPMorgan Chase", "NYSE", 212.4],
  ["V", "Visa Inc.", "NYSE", 285.6],
  ["MA", "Mastercard Inc.", "NYSE", 485.2],
  ["UNH", "UnitedHealth Group", "NYSE", 585.4],
  ["XOM", "Exxon Mobil", "NYSE", 118.6],
  ["JNJ", "Johnson & Johnson", "NYSE", 152.4],
  ["PG", "Procter & Gamble", "NYSE", 168.8],
  ["HD", "Home Depot", "NYSE", 368.4],
  ["LLY", "Eli Lilly", "NYSE", 785.2],
  ["ABBV", "AbbVie Inc.", "NYSE", 172.6],
  ["CVX", "Chevron Corp.", "NYSE", 158.4],
  ["MRK", "Merck & Co.", "NYSE", 112.8],
  ["WMT", "Walmart Inc.", "NYSE", 68.4],
  ["PEP", "PepsiCo Inc.", "NASDAQ", 172.6],
  ["KO", "Coca-Cola Co.", "NYSE", 62.8],
  ["BAC", "Bank of America", "NYSE", 42.6],
  ["MCD", "McDonald's Corp.", "NYSE", 285.4],
  ["ABT", "Abbott Laboratories", "NYSE", 112.8],
  ["DHR", "Danaher Corp.", "NYSE", 252.6],
  ["LIN", "Linde plc", "NYSE", 452.8],
  ["DIS", "Walt Disney Co.", "NYSE", 98.4],
  ["VZ", "Verizon Communications", "NYSE", 42.6],
  ["WFC", "Wells Fargo", "NYSE", 58.8],
  ["PM", "Philip Morris International", "NYSE", 98.4],
  ["NEE", "NextEra Energy", "NYSE", 72.6],
  ["MS", "Morgan Stanley", "NYSE", 98.4],
  ["HON", "Honeywell International", "NASDAQ", 212.6],
  ["IBM", "IBM Corp.", "NYSE", 182.8],
  ["UNP", "Union Pacific", "NYSE", 242.4],
  ["CAT", "Caterpillar Inc.", "NYSE", 342.6],
  ["GE", "GE Aerospace", "NYSE", 172.8],
  ["RTX", "RTX Corp.", "NYSE", 118.4],
  ["LOW", "Lowe's Companies", "NYSE", 242.6],
  ["SPGI", "S&P Global", "NYSE", 452.8],
  ["BLK", "BlackRock Inc.", "NYSE", 885.4],
  ["DE", "Deere & Company", "NYSE", 385.2],
  ["ELV", "Elevance Health", "NYSE", 512.6],
  ["PLD", "Prologis Inc.", "NYSE", 128.4],
  ["CB", "Chubb Ltd", "NYSE", 262.8],
  ["PGR", "Progressive Corp.", "NYSE", 242.4],
  ["SO", "Southern Company", "NYSE", 82.6],
  ["DUK", "Duke Energy", "NYSE", 108.4],
  ["BSX", "Boston Scientific", "NYSE", 82.8],
  ["NOC", "Northrop Grumman", "NYSE", 485.4],
  ["MMC", "Marsh McLennan", "NYSE", 212.6],
  ["CI", "Cigna Group", "NYSE", 342.8],
  ["AON", "Aon plc", "NYSE", 342.4],
  ["C", "Citigroup Inc.", "NYSE", 62.8],
  ["USB", "US Bancorp", "NYSE", 48.4],
  ["TGT", "Target Corp.", "NYSE", 152.6],
  ["F", "Ford Motor Co.", "NYSE", 11.2],
  ["GM", "General Motors", "NYSE", 48.6],
  ["DAL", "Delta Air Lines", "NYSE", 52.4],
  ["COP", "ConocoPhillips", "NYSE", 118.8],
];

// Auxiliary group — powers landing ticker, cards and popups
const COMMODITIES = [
  ["XAU/USD", "Gold / US Dollar", "COMEX", 4165.27],
  ["XAG/USD", "Silver / US Dollar", "COMEX", 56.836],
  ["USOIL", "WTI Crude Oil", "NYMEX", 78.35],
];

const INDICES = [
  ["NIFTY 50", "NIFTY 50 Index", "NSE", 25044.65],
  ["BANK NIFTY", "Nifty Bank Index", "NSE", 51220.4],
  ["SENSEX", "BSE Sensex", "BSE", 81506.09],
  ["FINNIFTY", "Nifty Financial Services", "NSE", 23915.6],
];

export const INSTRUMENTS = [
  ...FOREX.map(([s, n, p]) => record(s, n, "forex", "OTC Interbank", p, "twelvedata-forex")),
  ...CRYPTO.map(([s, n, p]) => record(s, n, "crypto", "Aggregated Spot", p, "coingecko")),
  ...INDIA.map(([s, n, p]) => record(s, n, "india", "NSE", p, "upstox-nse")),
  ...US.map(([s, n, e, p]) => record(s, n, "us", e, p, "polygon-stocks")),
  ...COMMODITIES.map(([s, n, e, p]) => record(s, n, "commodity", e, p, "twelvedata-commodities")),
  ...INDICES.map(([s, n, e, p]) => record(s, n, "index", e, p, "dhan-india", false)),
];

export const instrumentBySymbol = Object.fromEntries(INSTRUMENTS.map((i) => [i.symbol, i]));

export const SELECTOR_CATEGORIES = [
  { id: "index", label: "Indices" },
  { id: "commodity", label: "Commodities" },
  { id: "crypto", label: "Crypto" },
  { id: "forex", label: "Forex" },
  { id: "india", label: "Indian Stocks" },
  { id: "us", label: "US Stocks" },
];

export const CATEGORY_LABELS = {
  forex: "Forex",
  crypto: "Crypto",
  india: "NSE India",
  us: "US Stocks",
  commodity: "Commodities",
  index: "Indices",
};

export const decimalsFor = (symbol) => {
  if (symbol === "XAG/USD" || symbol === "XAGUSD") return 3;
  const rec = instrumentBySymbol[symbol];
  const p = rec?.price ?? 100;
  if (rec?.category === "forex") return symbol.includes("JPY") ? 3 : 4;
  if (p < 0.01) return 7;
  if (p < 1) return 5;
  return 2;
};

export const formatRegPrice = (symbol, priceOverride) => {
  const rec = instrumentBySymbol[symbol];
  const p = priceOverride ?? rec?.price;
  if (p == null) return "—";
  const d = decimalsFor(symbol);
  return p.toLocaleString("en-US", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
};

// Deterministic per-symbol sample daily change — stable across cards, hover
// cards, popups and the overview so every surface tells the same story.
export const sampleChange = (symbol) => {
  let h = 0;
  for (let i = 0; i < symbol.length; i++) h = (Math.imul(h, 31) + symbol.charCodeAt(i)) | 0;
  const v = (((h >>> 0) % 7001) - 3500) / 1000;
  return { value: v, pct: `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`, positive: v >= 0 };
};

const SESSION_LINES = {
  forex: "24h · Monday–Friday",
  crypto: "24/7 · always open",
  commodity: "Exchange session hours",
  index: "Exchange session hours · indicative",
  india: "NSE · 09:15–15:30 IST",
  us: "Regular trading hours",
};

// Registry-derived hover-card detail for instruments without curated notes
export const registryDetail = (symbol) => {
  const rec = instrumentBySymbol[symbol];
  if (!rec) return null;
  const chg = sampleChange(symbol);
  return {
    name: rec.name,
    category: `${CATEGORY_LABELS[rec.category]} · ${rec.exchange}`,
    price: formatRegPrice(symbol),
    change: chg.pct,
    positive: chg.positive,
    session: SESSION_LINES[rec.category],
    note: rec.realtime
      ? "Reference quote from the LiquidityLens registry — simulated sample data."
      : "Delayed-feed instrument — registry reference quote, simulated sample data.",
  };
};

// ── Heatmap data: weights + per-period sample performance ────────────────
// Phase 2 replaces both fields with live provider values; the treemap reads
// these registry fields and recomputes whenever they change.
const WEIGHT_SCALE = { forex: 60, crypto: 100, india: 80, us: 100, commodity: 40, index: 30 };

INSTRUMENTS.forEach((inst) => {
  const peers = INSTRUMENTS.filter((i) => i.category === inst.category);
  inst.weight =
    Math.round(WEIGHT_SCALE[inst.category] * Math.exp(-peers.indexOf(inst) * 0.055) * 10) / 10;
});

export const HEAT_PERIODS = ["1D", "1W", "1M", "3M", "YTD"];
const PERIOD_SCALE = { "1D": 3.5, "1W": 7, "1M": 12, "3M": 20, YTD: 30 };

export const perfChange = (symbol, period) => {
  if (period === "1D") {
    const c = sampleChange(symbol);
    return { ...c, scale: PERIOD_SCALE["1D"] };
  }
  const seedStr = `${symbol}|${period}`;
  let h = 0;
  for (let i = 0; i < seedStr.length; i++) h = (Math.imul(h, 31) + seedStr.charCodeAt(i)) | 0;
  const scale = PERIOD_SCALE[period] ?? 3.5;
  const v = (((h >>> 0) % 7001) / 7000) * 2 * scale - scale;
  return { value: v, pct: `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`, positive: v >= 0, scale };
};
