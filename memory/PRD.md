# LiquidityLens — PRD

## Original problem statement
Build Phase 1 of a multi-market trading dashboard focused on identifying potential stop-loss hunts, liquidity zones, and other market areas where price may react. Landing page + UI foundation only. Cinematic near-black environment with floating dimensional market panels, restrained white/amber lighting (reference image = mood inspiration only; original brand/layout). Product will eventually cover crypto, forex, commodities, Indian markets, US markets with liquidity analysis, news, heatmap, economic calendar, market-data APIs, and an AI analysis bot. No external APIs or AI bot in Phase 1. Include "Coming soon" previews for the five modules, simulated labelled data, loading/empty/unavailable states, responsive layouts, and placeholder integration points.

## User personas
- Active retail / semi-professional multi-market traders who want to see where liquidity sits before price reaches it.
- Visitors evaluating the product who join the early-access waitlist.

## Architecture
- Frontend: React 19 (CRA/craco), Tailwind, Framer Motion (reveals + 3D panels), Lenis (momentum scroll), sonner (toasts), lucide-react icons.
- Landing composition: `src/pages/LandingPage.jsx` assembling `src/components/landing/*` (Header, Hero, MarketPanel, TickerMarquee, Pillars, Markets, Modules, Workflow, WaitlistCTA, Footer, Logo, Reveal).
- Simulated data: `src/data/simulated.js` — single swap point for Phase 2 live API data (marked in file header).
- Design system: `src/index.css` (tokens, panel-metal/panel-glass/glow utilities) + `tailwind.config.js` (Outfit display, Plus Jakarta Sans body, JetBrains Mono data).
- Backend: FastAPI template untouched (no Phase 1 endpoints needed). No auth, no DB writes.
- Integration placeholders: waitlist forms show demo toast only; header Login/Signup are disabled "Soon" buttons.

## Core requirements (static)
- Cinematic near-black aesthetic, amber accents, readable heading/CTA over 3D visuals
- All market data simulated and visibly labelled; disclaimer that no move is guaranteed
- Five module previews (Market Overview, Liquidity-Zone Analysis, News, Market Heatmap, Economic Calendar) with Normal/Loading/Empty/Unavailable states
- Responsive desktop + mobile; data-testids on all interactive elements

## Implemented (2026-11-19, liquidity preview CTA)
- "Open Liquidity Zones terminal" amber button at the bottom of the Liquidity-Zone Analysis preview → navigates to /liquidity-zones; keyboard-accessible (verified via focus + Enter); other four previews unchanged

## Implemented (2026-11-19, overview row hover cards)
- Every Market Overview row (all 267 instruments, all six tabs) now raises the same 3D detail hover card as the ticker/chips — curated notes for the original 21, registry-derived cards (name, category·exchange, price, deterministic change, session line, SIMULATED badge) for the rest; keyboard focus and Escape work as elsewhere

## Implemented (2026-11-13, overview market-type tabs + state-toggle removal)
- Market Overview preview is now a six-tab market-type browser: Crypto (default, 50), Indian Stocks (100), US Stocks (100), Forex (10), Commodities (3), Indices (4) — separate registry-driven scrollable list per tab with per-tab count header and animated list transitions
- Normal/Loading/Empty/Unavailable toggles removed from all five module previews; state components retained in Modules.jsx for the Phase 2 dashboard

## Implemented (2026-11-13, treemap market heatmap)
- New full-width `#heatmap` section between Modules and Workflow: squarified treemap (`src/lib/treemap.js` — squarify + green/grey/red performance color scale), five category tabs (Commodities/Forex/US/Indian/Crypto), five periods (1D/1W/1M/3M/YTD), stats strip (count, advancing, declining, weighted avg, strongest, weakest), hover tooltip, click popup with "Open in Liquidity Zones" deep-link into the terminal via global instrument context
- Registry extended: per-instrument `weight` (category-scaled, rank-decayed data field) + `perfChange(symbol, period)` deterministic per-period performance (1D delegates to existing sampleChange so surfaces agree); SIMULATED source line + timestamp on the treemap
- Modules heatmap preview is now a compact weight-sized teaser strip with "Open full heatmap" scroll link; UI-state toggles hidden for the heatmap tab (kept for the other four modules)
- Box size encodes weight only (verified: BTC box width identical across 1D→1M); mobile keeps proportions via 860px min-width horizontal scroll; reduced-motion disables layout transitions

## Implemented (2026-11-13, selector overlap fix + full-universe coverage)
- Fixed reported bug: instrument selector modal is now rigid (fixed-height search header, recents strip, tab bar, footer; only the list scrolls with min-h-0) — verified by bounding-box measurements at 1366×500 and 375×600, no overlap with recents present
- Market coverage cards hold complete scrollable lists (slim amber scrollbar, count badge): Crypto 50, Forex 10, Commodities 3, Indian 104 (4 indices + 100 stocks), US 100; card heights uniform
- Registry-derived hover detail fallback (`registryDetail`) + deterministic per-symbol sample change (`sampleChange`) in registry.js — every instrument gets a hover card, and the same sample change appears on card/hover/popup/overview (verified RELIANCE −2.79% on both hover card and modal row)
- Segment popups now list the complete segment, scrollable with sticky header/footer; Indian Markets grouped into Indices / Stocks sections; US Equities shows all 100 rows
- Market Overview preview = sectioned 267-instrument scrollable list (Forex / Crypto / Commodities / Indian Indices / Indian Stocks / US Stocks) with sticky section headers and total count
- NOTE: the mandated testing_agent subagent does not exist in this environment (tool_search returned none); verification was done via Playwright screenshots + DOM measurements

## Implemented (2026-11-13, 260-instrument universe)
- Central registry (`src/data/registry.js`): 267 records — 10 forex, 50 crypto, 100 NSE stocks, 100 US stocks + auxiliary commodities/indices — each with name, category, exchange, base/quote, timeframes, provider mapping, OHLC/realtime flags, status, reference price. Validated by `scripts/refresh-registry.mjs` (on-demand refresh/validation + snapshot to scripts/registry-snapshot.json)
- InstrumentSelector (`src/components/terminal/InstrumentSelector.jsx`): command-palette modal with 4 category tabs + Favorites tab, live search across names/tickers, alphabetical sort, per-row star, exchange/category badges, Active/Delayed badges, recents strip; Escape/X/backdrop close, scroll lock
- Global instrument context (`src/lib/instrumentContext.jsx`): selected symbol + favorites + recents (localStorage `ll-favorites`/`ll-recents`), shared by terminal and landing
- Terminal: native select replaced by selector trigger + favorite star; any of the 260 instruments charts via the shared engine (registry-priced, deterministic)
- Landing: "Browse all 260 instruments" compact selector in Coverage — picking one jumps to the terminal with that chart loaded; hero stat now "260 instruments tracked"; ticker derives prices from the registry
- Fixed: selector effect depending on inline onClose identity reset the search query on every parent render (found when favoriting mid-search)

## Implemented (2026-11-13, liquidity terminal)
- New route `/liquidity-zones`: full interactive candlestick terminal (lightweight-charts 4.2.3) with zoom/pan/crosshair/reset, BSL/SSL zone bands + level lines (strength-encoded opacity), sweep markers, dashed LAST price line
- Shared simulated market engine (`src/lib/marketEngine.js`): deterministic mulberry32-seeded candle generation per instrument+timeframe (smooth convergence to ticker base price), swing-cluster liquidity detection with strength scores, sweep events, and stats — verified stable across all 77 instrument/timeframe combos
- Controls: 11-instrument selector (Forex/Crypto/Commodities, grouped), 7 timeframe pills (1m–1D), BSL/SSL/Sweeps toggles, chart reset
- Panels: Liquidity Pools (click to select + chart highlight), Sweep Tape, Liquidity Statistics (counts + BSL/SSL meter), Selected Level Details (classification/price/strength/detected/status); chart zone click also selects
- Header "Liquidity Zones" nav tab (desktop + mobile); header nav is now router-aware (works from any route)
- Landing Modules "Liquidity-Zone Analysis" preview re-wired to the same engine (BTC/USD 15m output matches terminal exactly)
- Fixed: StrictMode double-mount stale-series crash in chart effect; final-candle price spike (smooth normalization instead of pinning)

## Implemented (2026-10-26, consistency pass)
- Sound system fully removed: engine file deleted, header speaker toggle removed, panel tick wiring removed, `ll-sound-muted` preference abandoned
- Unified 21-instrument universe as single source (`tickerItems` + `instrumentDetails` in simulated.js): market card chips now list real symbols per segment (SOL/SPY dropped); hero stat reads "21 instruments tracked"; Market Overview preview lists all 21 in a scrollable panel; Market Heatmap preview renders 21 tiles
- Per-symbol hover detail cards on every market-card chip (each chip shows its own instrument — verified NVDA chip → NVIDIA Corp. card)
- Market segment modal (`MarketModal.jsx`): click/Enter on a coverage card opens a centered glass popup with segment note, session, and full instrument list with simulated quotes; closes via X, Escape, or backdrop; locks Lenis + body scroll while open
- HoverDetailCard now stops click/key propagation so chip taps don't trigger the parent card's modal

## Implemented (2026-10-26, sound + ticker expansion) [sound portion superseded/removed same day]
- Web Audio sound engine (`src/lib/sound.js`): synthesized ambient hum (55/82.5 Hz, lowpassed, near-subliminal) + throttled filtered tick on hero panel hover; starts only after first pointerdown (autoplay-safe); no audio assets
- Header speaker toggle (desktop + mobile) mutes/unmutes all sound; preference persisted in localStorage (`ll-sound-muted`)
- Ticker expanded 8 → 21 instruments across crypto, forex (6 majors), commodities (XAU/XAG/USOIL), Indian indices (NIFTY 50, BANK NIFTY, SENSEX, FINNIFTY), US equities (AAPL, MSFT, NVDA, GOOGL, AMZN, TSLA); seamless doubled-track loop at 115s; reduced-motion fallback = static horizontally scrollable row
- Simulated detail data + hover cards for all 21 instruments (incl. "Alphabet Inc. · Class A" for GOOGL)

## Implemented (2026-10-23, polish pass)
- Hero badge removed; headline opens the page directly; hero spacing rebalanced
- Scene-wide cursor parallax on the hero 3D panels (spring-eased, fine-pointer only, respects prefers-reduced-motion)
- New ticker typography: Chakra Petch (symbols) + IBM Plex Mono (prices/changes)
- Reusable `HoverDetailCard` component: 3D tilt toward cursor, anchored flip positioning, portal-rendered, SIMULATED badge, keyboard (focus/Enter/Escape), touch tap, scroll-to-dismiss; wired to all 8 ticker items and 5 market coverage cards
- Ticker pauses on hover and while a detail card is open (CSS class-based pause)
- Simulated per-instrument and per-market detail data added to `src/data/simulated.js`

## Implemented (2026-10-23)
- Landing page: kinetic hero (masked heading reveal, 4 floating 3D market panels BTC/XAU/AAPL/NIFTY with sparklines + simulated telemetry badge), waitlist form with validation + toast + success state
- Editorial ticker marquee (8 symbols + liquidity alerts, SIMULATED tag)
- Pillars section (stop-hunt detection, liquidity mapping, multi-market radar, AI copilot w/ "In development" badge)
- Markets section (5 coverage cards + roadmap card)
- Modules section: tabbed previews for all 5 modules with working UI-state switcher (Normal/Loading/Empty/Unavailable), COMING SOON + SIMULATED badges
- Workflow strip (3 steps), Waitlist CTA card, Footer with simulated-data disclaimer
- Header: glass fixed nav, disabled Login/Signup "Soon" placeholders, mobile menu (hamburger < lg)
- Favicon + page title/meta; verified at 375/768/1366px; backend health OK

## Implemented (2026-11-19, live-data bug fixes across all surfaces)
- Fixed stale-data bugs: hover detail cards (Market Overview rows, Markets chips, TickerMarquee), MarketModal header badge, and Liquidity-Zone preview card now consume live quotes via `applyLiveQuote()` / live `/api/market/candles`. All show LIVE badge + current prices (no more stale $94k BTC).
- Fixed candlestick chart: backend `candles_coingecko` now uses the `/ohlc` endpoint (real open/high/low/close) rebucketed to the requested timeframe, replacing the doji-only `/market_chart` line — chart renders proper green/red candles.
- Fixed Market Heatmap tile price labels to use live quote price (not just live %-change), so tiles show current prices with LIVE badge.

## Implemented (2026-11-19, live Economic Calendar via PipAtlas)
- Replaced the Finnhub calendar with the free, keyless PipAtlas endpoint (`/api/market/calendar` → `https://pipatlas.com/api/calendar`), keeping the same response shape, hourly MongoDB cache, and graceful SIMULATED fallback. No Finnhub key needed for the calendar anymore; it returns ~125 real upcoming events.
- `/api/market/status` now reports `calendar: live` (PipAtlas is keyless) regardless of the Finnhub key.
- Frontend CalendarPreview parses ISO dates and shows real events with a LIVE badge; module header badge is now data-driven per tab (News/Calendar = LIVE, others = SIMULATED) via `useQuotes().categories`.
- India/index markets remain on SIMULATED fallback (Upstox key still invalid — re-add later).

## Implemented (2026-11-19, "Going Live" data integration)
- Backend `market_data.py` proxies 6 providers → `/api/market/{status,quotes,candles,news,calendar}`, MongoDB cache, graceful fallback to simulated when a provider is unavailable (429/403/401 no longer 5xx — returns `{live:false}` so UI shows SIMULATED)
- Live providers verified: CoinGecko (crypto), Twelve Data (forex/commodities), Massive (US stocks), Marketaux (news). Finnhub calendar returns 403 (plan) and Upstox 401 (invalid key) — both fall back to SIMULATED, re-add keys later
- Frontend wired to `quotesContext` (30s poll): TickerMarquee, HeatmapSection (1D live + badge), Modules News (LIVE) + Calendar (SIMULATED fallback), OverviewPreview rows, MarketModal rows, LiquidityZonesPage (live candles via /api/market/candles, feed badge LIVE/DELAYED/SIMULATED)
- `/api/market/candles` for RELIANCE correctly falls back to simulated (Upstox key invalid); crypto/forex candles live

## Backlog
- P0: real auth (Login/Signup) + gated dashboard shell (/dashboard), real waitlist backend (email capture)
- P1: valid Upstox key to light up India/index markets live; AI analysis bot (Emergent LLM key); WebSocket streaming; automated registry refresh
- P2: options flow, on-chain liquidation maps, dark-pool markers, user watchlists, alert notifications

## Next tasks
1. Re-collect a valid Upstox API key to enable India/index markets (currently SIMULATED)
2. Build dashboard shell (/dashboard) reusing panel/glass primitives
3. Wire waitlist form to a real collection endpoint
4. Implement auth (JWT or Emergent Google Auth) for gated dashboard
