// PHASE 1 — All data in this file is SIMULATED sample content.
// Instrument identities and reference prices come from the central registry
// (src/data/registry.js); this file holds presentation metadata only.
import { formatRegPrice, INSTRUMENTS } from "./registry";

export const heroPanels = [
  {
    symbol: "BTC/USD",
    market: "Crypto",
    price: "$94,320.50",
    delta: "+4.12%",
    positive: true,
    note: "Ask liquidity swept at $95,200",
    rotateX: 8,
    rotateY: -12,
    delay: 0.45,
    floatDelay: "0s",
    className: "top-0 left-0 w-60 sm:w-64",
  },
  {
    symbol: "XAU/USD",
    market: "Commodities",
    price: "$2,745.80",
    delta: "+1.85%",
    positive: true,
    note: "Stop hunt detected at $2,730",
    rotateX: -6,
    rotateY: 10,
    delay: 0.65,
    floatDelay: "1.2s",
    className: "top-24 right-0 w-56 sm:w-60",
  },
  {
    symbol: "AAPL",
    market: "US Equities",
    price: "$232.10",
    delta: "+0.92%",
    positive: true,
    note: "Buy-side pool building",
    rotateX: 4,
    rotateY: -6,
    delay: 0.85,
    floatDelay: "2.1s",
    className: "bottom-24 left-2 w-52 sm:w-56",
  },
  {
    symbol: "NIFTY 50",
    market: "Indian Markets",
    price: "24,850.15",
    delta: "-0.34%",
    positive: false,
    note: "Orderbook imbalance forming",
    rotateX: 10,
    rotateY: 8,
    delay: 1.05,
    floatDelay: "0.6s",
    className: "bottom-0 right-4 w-60 sm:w-64",
  },
];

// Ticker display list — prices derive from the central registry
const TICKER_LIST = [
  // Crypto
  ["BTC/USD", "+4.12%", true],
  ["ETH/USD", "+2.31%", true],
  // Forex
  ["EUR/USD", "-0.18%", false],
  ["GBP/USD", "+0.22%", true],
  ["USD/JPY", "+0.41%", true],
  ["AUD/USD", "-0.09%", false],
  ["USD/CHF", "+0.06%", true],
  ["USD/CAD", "-0.12%", false],
  // Commodities
  ["XAU/USD", "+1.85%", true],
  ["XAG/USD", "+1.24%", true],
  ["USOIL", "-1.02%", false],
  // Indian indices
  ["NIFTY 50", "-0.34%", false],
  ["BANK NIFTY", "-0.61%", false],
  ["SENSEX", "-0.28%", false],
  ["FINNIFTY", "-0.45%", false],
  // US equities
  ["AAPL", "+0.92%", true],
  ["MSFT", "+1.14%", true],
  ["NVDA", "+3.44%", true],
  ["GOOGL", "+0.67%", true],
  ["AMZN", "-0.54%", false],
  ["TSLA", "-2.21%", false],
];

export const tickerItems = TICKER_LIST.map(([symbol, delta, positive]) => ({
  symbol,
  price: formatRegPrice(symbol),
  delta,
  positive,
}));

export const tickerAlerts = [
  "SWEEP ALERT — BTC ask liquidity taken at $95,200",
  "POOL BUILDING — XAU/USD buy-side cluster at $2,730",
  "IMBALANCE — NIFTY 50 institutional delta rising",
];

// Simulated per-instrument detail for hover cards
export const instrumentDetails = {
  "BTC/USD": {
    name: "Bitcoin / US Dollar",
    category: "Crypto · Perpetual & spot",
    price: "$94,320.50",
    change: "+4.12%",
    positive: true,
    session: "24/7 · US hours active",
    note: "Ask liquidity swept at $95,200; stop cluster above is thinning after the sweep.",
  },
  "ETH/USD": {
    name: "Ethereum / US Dollar",
    category: "Crypto · Perpetual & spot",
    price: "$3,412.80",
    change: "+2.31%",
    positive: true,
    session: "24/7 · US hours active",
    note: "Buy-side pool building near $3,350; funding neutral across major perp venues.",
  },
  "EUR/USD": {
    name: "Euro / US Dollar",
    category: "Forex · Major pair",
    price: "1.0842",
    change: "-0.18%",
    positive: false,
    session: "London–New York overlap live",
    note: "Range liquidity stacked at the 1.0800 and 1.0900 handles; dollar soft post-Fed minutes.",
  },
  "XAU/USD": {
    name: "Gold / US Dollar",
    category: "Commodities · Metals",
    price: "$2,745.80",
    change: "+1.85%",
    positive: true,
    session: "COMEX session active",
    note: "Sell-side stops swept at $2,730 before reversal — a classic stop-hunt signature.",
  },
  AAPL: {
    name: "Apple Inc.",
    category: "US Equities · NASDAQ",
    price: "$232.10",
    change: "+0.92%",
    positive: true,
    session: "NYSE regular hours",
    note: "Buy-side pool building under $230; dark-pool prints clustered at $228.50.",
  },
  NVDA: {
    name: "NVIDIA Corp.",
    category: "US Equities · NASDAQ",
    price: "$131.25",
    change: "+3.44%",
    positive: true,
    session: "NYSE regular hours",
    note: "Momentum sweep through $130 cleared resting offers; watch for retrace into the void.",
  },
  "NIFTY 50": {
    name: "NIFTY 50 Index",
    category: "Indian Markets · NSE",
    price: "24,850.15",
    change: "-0.34%",
    positive: false,
    session: "NSE open · 09:15–15:30 IST",
    note: "Institutional orderbook imbalance forming near 24,800; expiry-week pinning in play.",
  },
  "BANK NIFTY": {
    name: "Nifty Bank Index",
    category: "Indian Markets · NSE",
    price: "51,220.40",
    change: "-0.61%",
    positive: false,
    session: "NSE open · 09:15–15:30 IST",
    note: "Sell-side liquidity resting under 51,000; intraday VWAP rejection on rising delta.",
  },
  "GBP/USD": {
    name: "British Pound / US Dollar",
    category: "Forex · Major pair",
    price: "1.2694",
    change: "+0.22%",
    positive: true,
    session: "London session active",
    note: "Cable bid on a softer dollar; stops clustered under 1.2650.",
  },
  "USD/JPY": {
    name: "US Dollar / Japanese Yen",
    category: "Forex · Major pair",
    price: "154.82",
    change: "+0.41%",
    positive: true,
    session: "Tokyo–London handoff",
    note: "Intervention watch above 155.00; buy stops stacked over the figure.",
  },
  "AUD/USD": {
    name: "Australian Dollar / US Dollar",
    category: "Forex · Major pair",
    price: "0.6512",
    change: "-0.09%",
    positive: false,
    session: "Sydney session winding down",
    note: "Rangebound; sell-side liquidity resting under the 0.6500 handle.",
  },
  "USD/CHF": {
    name: "US Dollar / Swiss Franc",
    category: "Forex · Major pair",
    price: "0.8891",
    change: "+0.06%",
    positive: true,
    session: "London session active",
    note: "Quiet drift higher; safe-haven bids parked near 0.8850.",
  },
  "USD/CAD": {
    name: "US Dollar / Canadian Dollar",
    category: "Forex · Major pair",
    price: "1.3945",
    change: "-0.12%",
    positive: false,
    session: "New York session active",
    note: "Tracking crude oil; sell stops gathered under 1.3900.",
  },
  "XAG/USD": {
    name: "Silver / US Dollar",
    category: "Commodities · Metals",
    price: "31.42",
    change: "+1.24%",
    positive: true,
    session: "COMEX session active",
    note: "Following gold's sweep; fresh pool building above $31.50.",
  },
  USOIL: {
    name: "WTI Crude Oil",
    category: "Commodities · Energy",
    price: "78.35",
    change: "-1.02%",
    positive: false,
    session: "NYMEX session active",
    note: "Inventory draw expected; liquidity shelf holding at $77.80.",
  },
  SENSEX: {
    name: "BSE Sensex",
    category: "Indian Markets · BSE",
    price: "81,506.09",
    change: "-0.28%",
    positive: false,
    session: "BSE open · 09:15–15:30 IST",
    note: "Mirroring NIFTY orderflow; institutional bids stacked near 81,200.",
  },
  FINNIFTY: {
    name: "Nifty Financial Services",
    category: "Indian Markets · NSE",
    price: "23,915.60",
    change: "-0.45%",
    positive: false,
    session: "NSE open · 09:15–15:30 IST",
    note: "Bank-heavy basket under pressure; sell-side pool under 23,800.",
  },
  MSFT: {
    name: "Microsoft Corp.",
    category: "US Equities · NASDAQ",
    price: "428.55",
    change: "+1.14%",
    positive: true,
    session: "NASDAQ regular hours",
    note: "Buy-side absorption at $425; call-side liquidity overhead at $432.",
  },
  GOOGL: {
    name: "Alphabet Inc. · Class A",
    category: "US Equities · NASDAQ",
    price: "178.90",
    change: "+0.67%",
    positive: true,
    session: "NASDAQ regular hours",
    note: "Quiet accumulation pattern; stops resting under $176.",
  },
  AMZN: {
    name: "Amazon.com Inc.",
    category: "US Equities · NASDAQ",
    price: "197.12",
    change: "-0.54%",
    positive: false,
    session: "NASDAQ regular hours",
    note: "Fading into the $195 pool; watch the opening-range low.",
  },
  TSLA: {
    name: "Tesla Inc.",
    category: "US Equities · NASDAQ",
    price: "248.98",
    change: "-2.21%",
    positive: false,
    session: "NASDAQ regular hours",
    note: "Sweep of $252 stops complete; sell-side magnet at $245.",
  },
};

// Simulated per-market detail for coverage-card hover cards
export const marketDetails = {
  Crypto: {
    name: "Crypto",
    category: "Digital assets · 24/7",
    price: "BTC $94,320.50",
    change: "+4.12%",
    positive: true,
    session: "Always open · US hours active",
    note: "Perp funding neutral; liquidation clusters mapped above $95,200 and below $92,900.",
  },
  Forex: {
    name: "Forex",
    category: "FX majors & crosses",
    price: "EUR/USD 1.0842",
    change: "-0.18%",
    positive: false,
    session: "London–New York overlap live",
    note: "Session liquidity windows drive the sweeps; Asia-session ranges get raided at London open.",
  },
  Commodities: {
    name: "Commodities",
    category: "Metals & energy",
    price: "XAU/USD $2,745.80",
    change: "+1.85%",
    positive: true,
    session: "COMEX session active",
    note: "Institutional shelf levels on gold and crude mark where large resting orders historically defend.",
  },
  "Indian Markets": {
    name: "Indian Markets",
    category: "Index futures & cash",
    price: "NIFTY 24,850.15",
    change: "-0.34%",
    positive: false,
    session: "NSE open · 09:15–15:30 IST",
    note: "Expiry-week orderflow concentrates stops near round strikes; opening-range raids are frequent.",
  },
  "US Equities": {
    name: "US Equities",
    category: "Large caps & ETFs",
    price: "AAPL $232.10",
    change: "+0.92%",
    positive: true,
    session: "NYSE regular hours",
    note: "Dark-pool level markers highlight where institutional prints cluster away from the lit book.",
  },
};

export const pillars = [
  {
    icon: "Crosshair",
    title: "Stop-Loss Hunt Detection",
    body: "Maps clusters of resting stops around swing highs, equal lows, and round numbers — then flags when price is likely being engineered toward them.",
  },
  {
    icon: "Layers",
    title: "Liquidity-Zone Mapping",
    body: "Visualizes bid and ask pools, sweeps, and absorption zones so you can see where price is statistically likely to react.",
  },
  {
    icon: "Globe2",
    title: "Multi-Market Radar",
    body: "One lens across crypto, forex, commodities, Indian indices, and US equities — correlated liquidity in a single view.",
  },
  {
    icon: "Bot",
    title: "AI Copilot",
    body: "An analysis bot that narrates what the liquidity map is doing in plain language.",
    badge: "In development",
  },
];

const registrySymbols = (...cats) =>
  INSTRUMENTS.filter((i) => cats.includes(i.category)).map((i) => i.symbol);

export const markets = [
  {
    icon: "Bitcoin",
    name: "Crypto",
    body: "Perpetuals and spot pairs with liquidation-cluster overlays.",
    symbols: registrySymbols("crypto"),
  },
  {
    icon: "DollarSign",
    name: "Forex",
    body: "Majors and crosses with session liquidity windows.",
    symbols: registrySymbols("forex"),
  },
  {
    icon: "Gem",
    name: "Commodities",
    body: "Metals and energy with institutional shelf levels.",
    symbols: registrySymbols("commodity"),
  },
  {
    icon: "Landmark",
    name: "Indian Markets",
    body: "Index futures and cash-session orderflow zones.",
    symbols: registrySymbols("index", "india"),
  },
  {
    icon: "LineChart",
    name: "US Equities",
    body: "Large caps and index ETFs with dark-pool level markers.",
    symbols: registrySymbols("us"),
  },
];

export const modules = [
  {
    id: "overview",
    name: "Market Overview",
    tagline: "One screen, five markets.",
    description:
      "A unified grid of every asset you track, with liquidity status and sweep-risk labels next to each quote.",
    rows: [
      { symbol: "BTC/USD", venue: "Crypto", price: "94,320.50", change: "+4.12%", positive: true, signal: "Sweep risk high" },
      { symbol: "ETH/USD", venue: "Crypto", price: "3,412.80", change: "+2.31%", positive: true, signal: "Pool building" },
      { symbol: "EUR/USD", venue: "Forex", price: "1.0842", change: "-0.18%", positive: false, signal: "Rangebound" },
      { symbol: "XAU/USD", venue: "Metals", price: "2,745.80", change: "+1.85%", positive: true, signal: "Hunt detected" },
      { symbol: "AAPL", venue: "US Eq", price: "232.10", change: "+0.92%", positive: true, signal: "Neutral" },
      { symbol: "NIFTY 50", venue: "India", price: "24,850.15", change: "-0.34%", positive: false, signal: "Imbalance" },
    ],
  },
  {
    id: "liquidity",
    name: "Liquidity-Zone Analysis",
    tagline: "See the pools before price does.",
    description:
      "Depth-style visualization of resting liquidity above and below price, with a running tape of sweep events.",
    levels: [
      { price: "95,200", side: "Ask", width: 92, tag: "Swept" },
      { price: "94,850", side: "Ask", width: 64, tag: "Building" },
      { price: "93,400", side: "Bid", width: 78, tag: "Untested" },
      { price: "92,900", side: "Bid", width: 45, tag: "Building" },
    ],
    alerts: [
      { time: "14:32 UTC", text: "Stop hunt likely above 95,200 — cluster thinning" },
      { time: "13:58 UTC", text: "Bid pool absorbed at 93,400 without displacement" },
      { time: "12:41 UTC", text: "Equal highs formed at 94,850 — liquidity magnet" },
    ],
  },
  {
    id: "news",
    name: "News & Sentiment",
    tagline: "Context for every reaction.",
    description:
      "Curated macro and market headlines scored by expected impact and mapped to the assets they move.",
    items: [
      { source: "Macro Desk", time: "09:12", title: "Fed minutes hint at slower balance-sheet runoff; dollar softens", impact: "High", sentiment: "Risk-on" },
      { source: "Crypto Wire", time: "08:47", title: "Spot BTC ETF inflows hit three-week high ahead of options expiry", impact: "Medium", sentiment: "Bullish" },
      { source: "Energy Brief", time: "07:30", title: "OPEC+ compliance steady; crude holds above key liquidity shelf", impact: "Low", sentiment: "Neutral" },
    ],
  },
  {
    id: "heatmap",
    name: "Market Heatmap",
    tagline: "Liquidity distribution at a glance.",
    description:
      "A sector-and-asset heatmap showing where liquidity is concentrating and where it's being pulled.",
    tiles: [
      { name: "BTC", value: 3.2 }, { name: "ETH", value: 2.1 }, { name: "SOL", value: -1.4 },
      { name: "XAU", value: 1.8 }, { name: "CL", value: -0.6 }, { name: "EUR", value: -0.2 },
      { name: "AAPL", value: 0.9 }, { name: "NVDA", value: 3.4 }, { name: "TSLA", value: -2.2 },
      { name: "NIFTY", value: -0.3 }, { name: "SPY", value: 0.6 }, { name: "JPY", value: -1.1 },
    ],
  },
  {
    id: "calendar",
    name: "Economic Calendar",
    tagline: "Know when volatility is scheduled.",
    description:
      "High-impact central bank and macro events, paired with a forecast of expected liquidity conditions.",
    events: [
      { time: "08:30", currency: "USD", event: "CPI m/m", impact: "High", forecast: "0.2%" },
      { time: "10:00", currency: "USD", event: "Fed Chair Speech", impact: "High", forecast: "—" },
      { time: "14:00", currency: "EUR", event: "ECB Rate Decision", impact: "High", forecast: "3.15%" },
      { time: "05:00", currency: "INR", event: "RBI Policy Minutes", impact: "Medium", forecast: "—" },
    ],
  },
];

export const workflowSteps = [
  {
    step: "01",
    title: "Aggregate the orderflow",
    body: "Orderbook streams, session volume, and event data are pulled into one normalized feed per market.",
  },
  {
    step: "02",
    title: "Synthesize the zones",
    body: "The engine clusters resting stops and pools into ranked liquidity zones, then scores sweep probability.",
  },
  {
    step: "03",
    title: "Alert the reaction",
    body: "When price approaches a high-value zone, you get a clear signal — before the hunt, not after.",
  },
];
