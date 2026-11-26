import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import {
  RotateCcw,
  Crosshair,
  Layers,
  Radio,
  BarChart3,
  Info,
  ChevronDown,
  Star,
  Download,
  Sliders,
  Maximize2,
  Activity,
  FileSpreadsheet,
  TrendingUp,
  Zap,
  Compass,
  Cpu,
} from "lucide-react";
import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Footer";
import { Reveal } from "@/components/landing/Reveal";
import { FeedBadge } from "@/components/landing/FeedBadge";
import { LiquidityChart } from "@/components/terminal/LiquidityChart";
import { InstrumentSelector } from "@/components/terminal/InstrumentSelector";
import { DrawingRail } from "@/components/terminal/DrawingRail";
import { DrawingSettingsModal } from "@/components/terminal/DrawingSettingsModal";
import { HistoricalDataModal } from "@/components/terminal/HistoricalDataModal";
import { IndicatorLibraryModal } from "@/components/terminal/IndicatorLibraryModal";
import { RegionPivotsCard } from "@/components/terminal/RegionPivotsCard";
import { SubChartPane } from "@/components/terminal/SubChartPane";
import { IctAiIntelligencePanel } from "@/components/terminal/IctAiIntelligencePanel";
import { IctChecklistModal } from "@/components/terminal/IctChecklistModal";
import { IctModelAnalyticsModal } from "@/components/terminal/IctModelAnalyticsModal";
import { useInstrument } from "@/lib/instrumentContext";
import { instrumentBySymbol, CATEGORY_LABELS } from "@/data/registry";
import {
  generateMarket,
  detectLiquidity,
  formatPrice,
  formatTime,
  TIMEFRAMES,
} from "@/lib/marketEngine";
import {
  calculateEMA,
  calculateBollingerBands,
  calculateRSI,
  calculateWilliamsR,
  calculateATR,
  classifyBRCCandles,
  calculateRegionPivots,
} from "@/lib/indicators";

const API = process.env.REACT_APP_BACKEND_URL;

const SIDE_CHIP = {
  BSL: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  SSL: "border-sky-500/30 bg-sky-500/10 text-sky-400",
};

const StatusChip = ({ status }) => {
  const styles = {
    Swept: "border-rose-500/30 bg-rose-500/10 text-rose-400",
    Building: "border-amber-500/30 bg-amber-500/10 text-amber-400",
    Untouched: "border-white/10 bg-white/[0.04] text-slate-400",
  };
  return (
    <span className={`rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] ${styles[status]}`}>
      {status}
    </span>
  );
};

const Panel = ({ title, icon: Icon, testId, children, className = "" }) => (
  <div className={`panel-glass rounded-2xl p-5 ${className}`} data-testid={testId}>
    <div className="mb-4 flex items-center gap-2 border-b border-white/[0.07] pb-3">
      <Icon className="h-4 w-4 text-amber-500/80" />
      <h3 className="font-mono text-[11px] uppercase tracking-[0.22em] text-slate-400">{title}</h3>
    </div>
    {children}
  </div>
);

const Toggle = ({ label, active, onClick, testId }) => (
  <button
    data-testid={testId}
    onClick={onClick}
    aria-pressed={active}
    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] transition-all duration-200 ${
      active
        ? "border-amber-500/40 bg-amber-500/[0.1] text-amber-300"
        : "border-white/10 text-slate-500 hover:text-slate-300"
    }`}
  >
    <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-amber-400" : "bg-slate-600"}`} />
    {label}
  </button>
);

const PoolsPanel = ({ zones, symbol, selected, onSelect }) => {
  const sorted = [...zones].sort((a, b) => b.strength - a.strength);
  return (
    <Panel title="Liquidity Pools" icon={Layers} testId="pools-panel">
      {sorted.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500" data-testid="pools-empty">
          No significant pools in range on this series.
        </p>
      ) : (
        <div className="max-h-[380px] space-y-2.5 overflow-y-auto pr-1">
          {sorted.map((z) => {
            const isSel = selected?.id === z.id;
            return (
              <button
                key={z.id}
                data-testid={`pool-${z.id}`}
                onClick={() => onSelect(isSel ? null : z)}
                aria-pressed={isSel}
                className={`w-full rounded-xl border p-3 text-left transition-all duration-200 ${
                  isSel
                    ? "border-amber-500/40 bg-amber-500/[0.08]"
                    : "border-white/[0.06] bg-white/[0.02] hover:border-white/15"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] ${SIDE_CHIP[z.side]}`}>
                      {z.side}
                    </span>
                    <span className="font-tickermono text-sm text-white">
                      {formatPrice(symbol, z.price)}
                    </span>
                  </div>
                  <StatusChip status={z.status} />
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                    <div
                      className={`h-full rounded-full ${
                        z.side === "BSL"
                          ? "bg-gradient-to-r from-amber-500/40 to-amber-400"
                          : "bg-gradient-to-r from-sky-500/40 to-sky-400"
                      }`}
                      style={{ width: `${z.strength}%` }}
                    />
                  </div>
                  <span className="font-tickermono text-[10px] text-slate-500">{z.strength}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </Panel>
  );
};

const DetailsPanel = ({ zone, symbol }) => (
  <Panel title="Selected Level" icon={Crosshair} testId="details-panel">
    {zone ? (
      <div className="space-y-3.5" data-testid="details-content">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500">Classification</span>
          <span className={`rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] ${SIDE_CHIP[zone.side]}`}>
            {zone.side === "BSL" ? "Buy-side liquidity" : "Sell-side liquidity"}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500">Price</span>
          <span className="font-tickermono text-lg font-semibold text-white">
            {formatPrice(symbol, zone.price)}
          </span>
        </div>
        <div>
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500">Strength</span>
            <span className="font-tickermono text-xs text-slate-300">{zone.strength}/100</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500/50 to-amber-400"
              style={{ width: `${zone.strength}%` }}
            />
          </div>
        </div>
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500">Detected</span>
          <span className="font-tickermono text-xs text-slate-300">{formatTime(zone.startTime)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500">Status</span>
          <StatusChip status={zone.status} />
        </div>
        <p className="border-t border-white/[0.07] pt-3 text-[11px] leading-relaxed text-slate-500">
          {zone.touches} touch{zone.touches > 1 ? "es" : ""} clustered at this level.
          {zone.status === "Swept"
            ? ` Stops were taken at ${formatTime(zone.sweptTime)} and price rejected back through the level.`
            : zone.status === "Building"
              ? " Price is approaching — sweep probability rising."
              : " Resting liquidity remains in place, waiting for price."}
        </p>
      </div>
    ) : (
      <div className="flex flex-col items-center py-6 text-center" data-testid="details-empty">
        <Info className="h-5 w-5 text-slate-600" />
        <p className="mt-2.5 max-w-[220px] text-xs leading-relaxed text-slate-500">
          Select a level from the pools list, or click a shaded zone on the chart.
        </p>
      </div>
    )}
  </Panel>
);

const TapePanel = ({ sweeps, symbol }) => (
  <Panel title="Sweep Tape" icon={Radio} testId="sweep-tape">
    {sweeps.length === 0 ? (
      <p className="py-6 text-center text-sm text-slate-500" data-testid="tape-empty">
        No sweeps recorded on this series yet.
      </p>
    ) : (
      <div className="max-h-[220px] space-y-2.5 overflow-y-auto pr-1">
        {[...sweeps].reverse().map((s) => (
          <div
            key={s.zoneId}
            data-testid={`sweep-${s.zoneId}`}
            className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-2.5"
          >
            <span className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] ${SIDE_CHIP[s.side]}`}>
              {s.side}
            </span>
            <span className="font-tickermono text-xs text-slate-200">
              {formatPrice(symbol, s.price)}
            </span>
            <span className="ml-auto font-mono text-[10px] text-slate-500">
              {formatTime(s.time)}
            </span>
          </div>
        ))}
      </div>
    )}
  </Panel>
);

const StatsPanel = ({ stats, symbol }) => {
  return (
    <Panel title="Market Structure" icon={BarChart3} testId="stats-panel">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-center">
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">BSL Ratio</span>
          <p className="font-tickermono text-lg font-bold text-amber-400 mt-1">
            {stats.total ? Math.round((stats.bsl / stats.total) * 100) : 50}%
          </p>
        </div>
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-center">
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">SSL Ratio</span>
          <p className="font-tickermono text-lg font-bold text-sky-400 mt-1">
            {stats.total ? Math.round((stats.ssl / stats.total) * 100) : 50}%
          </p>
        </div>
      </div>
      <div className="mt-4">
        <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em]">
          <span className="text-amber-400/80">BSL · {stats.bsl}</span>
          <span className="text-sky-400/80">SSL · {stats.ssl}</span>
        </div>
        <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-white/[0.05]">
          <div
            className="h-full bg-gradient-to-r from-amber-500/60 to-amber-400"
            style={{ width: `${stats.total ? (stats.bsl / stats.total) * 100 : 50}%` }}
          />
          <div className="h-full flex-1 bg-gradient-to-r from-sky-400 to-sky-500/60" />
        </div>
      </div>
    </Panel>
  );
};

export default function LiquidityZonesPage() {
  const { symbol, setSymbol, favorites, toggleFavorite } = useInstrument();
  const [tf, setTf] = useState("15m");
  const [showBSL, setShowBSL] = useState(false);
  const [showSSL, setShowSSL] = useState(false);
  const [showSweeps, setShowSweeps] = useState(false);
  const [selected, setSelected] = useState(null);
  const [selectorOpen, setSelectorOpen] = useState(false);
  const chartApi = useRef(null);

  // Modals state
  const [histModalOpen, setHistModalOpen] = useState(false);
  const [indModalOpen, setIndModalOpen] = useState(false);
  const [regionPivotsBox, setRegionPivotsBox] = useState(null);
  const [checklistModalOpen, setChecklistModalOpen] = useState(false);
  const [analyticsModalOpen, setAnalyticsModalOpen] = useState(false);
  const [ictData, setIctData] = useState(null);

  // Drawing tools state
  const [activeTool, setActiveTool] = useState("cross");
  const [magnetActive, setMagnetActive] = useState(false);
  const [drawings, setDrawings] = useState([]);
  const [editingDrawing, setEditingDrawing] = useState(null);
  const [isDrawingSettingsOpen, setIsDrawingSettingsOpen] = useState(false);

  // Technical Indicators Configuration
  const [indConfig, setIndConfig] = useState({
    showEma9: false,
    showEma21: false,
    showEma58: false,
    showBb25: false,
    showBb30: false,
    showBrcBars: false,
    showBrcLabels: false,
    showClassicPivots: false,
    showFibPivots: false,
    showRsiPane: false,
    showWprPane: false,
    showIctKillzones: true,
  });

  // Local Historical Datasets cache (NIFTY 50, BTC/USD, ETH/USD, XAU/USD)
  const [localDatasets, setLocalDatasets] = useState({});
  const [niftyFullData, setNiftyFullData] = useState(null);
  const [liveBars, setLiveBars] = useState(null);
  const [feedState, setFeedState] = useState("loading");

  // Load all local real historical datasets on initial load
  useEffect(() => {
    fetch("/data/nifty50_full_data.json")
      .then((r) => r.json())
      .then((d) => {
        setNiftyFullData(d);
        setLocalDatasets((prev) => ({ ...prev, "NIFTY 50": d }));
      })
      .catch((err) => console.log("NIFTY 50 data fetch:", err));

    fetch("/data/btc_full_data.json")
      .then((r) => r.json())
      .then((d) => setLocalDatasets((prev) => ({ ...prev, "BTC/USD": d, "BTCUSDT": d })))
      .catch((err) => console.log("BTC data fetch:", err));

    fetch("/data/eth_full_data.json")
      .then((r) => r.json())
      .then((d) => setLocalDatasets((prev) => ({ ...prev, "ETH/USD": d, "ETHUSDT": d })))
      .catch((err) => console.log("ETH data fetch:", err));

    fetch("/data/xau_full_data.json")
      .then((r) => r.json())
      .then((d) => setLocalDatasets((prev) => ({ ...prev, "XAU/USD": d, "GOLD": d })))
      .catch((err) => console.log("XAU data fetch:", err));

    fetch("/data/ict_intelligence_data.json")
      .then((r) => r.json())
      .then((d) => setIctData(d))
      .catch((err) => console.log("ICT intelligence data fetch:", err));
  }, []);

  // Indicator delete helper
  const handleDeleteIndicator = useCallback((key) => {
    if (key === "showBSL") setShowBSL(false);
    else if (key === "showSSL") setShowSSL(false);
    else if (key === "showSweeps") setShowSweeps(false);
    else setIndConfig((c) => ({ ...c, [key]: false }));
  }, []);

  // Clear all active indicators helper
  const handleClearAllIndicators = useCallback(() => {
    setShowBSL(false);
    setShowSSL(false);
    setShowSweeps(false);
    setIndConfig({
      showEma9: false,
      showEma21: false,
      showEma58: false,
      showBb25: false,
      showBb30: false,
      showBrcBars: false,
      showBrcLabels: false,
      showClassicPivots: false,
      showFibPivots: false,
      showRsiPane: false,
      showWprPane: false,
      showIctKillzones: false,
    });
  }, []);

  // Fetch live candles if not using local datasets
  useEffect(() => {
    if (["NIFTY 50", "BTC/USD", "BTCUSDT", "ETH/USD", "ETHUSDT", "XAU/USD", "GOLD"].includes(symbol)) {
      setFeedState("live");
      return;
    }

    let dead = false;
    const load = async () => {
      try {
        const r = await fetch(`${API}/api/market/candles?symbol=${encodeURIComponent(symbol)}&timeframe=${tf}`);
        if (!r.ok) throw new Error();
        const d = await r.json();
        if (!dead && d.candles && d.candles.length > 5) {
          setLiveBars({ candles: d.candles, freshness: d.freshness || "live" });
          setFeedState(d.freshness === "delayed" ? "delayed" : "live");
        } else if (!dead) {
          setLiveBars(null);
          setFeedState("simulated");
        }
      } catch {
        if (!dead) {
          setLiveBars(null);
          setFeedState("simulated");
        }
      }
    };
    load();
    const id = setInterval(load, 30000);
    return () => { dead = true; clearInterval(id); };
  }, [symbol, tf]);

  // Unified Market Data with All Indicators
  const data = useMemo(() => {
    // 1. If any local dataset (NIFTY 50, BTC/USD, ETH/USD, XAU/USD) is selected
    const localData = localDatasets[symbol] || (symbol === "NIFTY 50" ? niftyFullData : null);
    if (localData) {
      const rawBars = localData[tf] || localData["15m"] || localData["1D"] || [];
      const isDaily = tf === "1D";

      const candles = rawBars.map((b) => {
        let tVal;
        if (isDaily && typeof b.time === "string" && b.time.length === 10) {
          tVal = b.time;
        } else {
          tVal = Math.floor(new Date(b.time.replace(" ", "T")).getTime() / 1000);
          if (isNaN(tVal)) tVal = Math.floor(new Date(b.time).getTime() / 1000);
        }
        return {
          time: tVal,
          open: b.open,
          high: b.high,
          low: b.low,
          close: b.close,
          brc: b.brc,
          relRange: b.rel_rng,
          rawTime: b.time,
        };
      });

      // Filter & deduplicate ascending
      const validCandles = candles
        .filter((c) => c.time && !isNaN(c.close))
        .sort((a, b) => (typeof a.time === "number" ? a.time - b.time : a.time.localeCompare(b.time)));

      const ema9 = rawBars.map((b, idx) => ({ time: validCandles[idx]?.time, value: b.ema9 })).filter((d) => d.time && d.value != null);
      const ema21 = rawBars.map((b, idx) => ({ time: validCandles[idx]?.time, value: b.ema21 })).filter((d) => d.time && d.value != null);
      const ema58 = rawBars.map((b, idx) => ({ time: validCandles[idx]?.time, value: b.ema58 })).filter((d) => d.time && d.value != null);

      const bb = {
        basis: rawBars.map((b, idx) => ({ time: validCandles[idx]?.time, value: b.bb_basis })).filter((d) => d.time && d.value != null),
        u25: rawBars.map((b, idx) => ({ time: validCandles[idx]?.time, value: b.bb_u25 })).filter((d) => d.time && d.value != null),
        l25: rawBars.map((b, idx) => ({ time: validCandles[idx]?.time, value: b.bb_l25 })).filter((d) => d.time && d.value != null),
        u30: rawBars.map((b, idx) => ({ time: validCandles[idx]?.time, value: b.bb_u30 })).filter((d) => d.time && d.value != null),
        l30: rawBars.map((b, idx) => ({ time: validCandles[idx]?.time, value: b.bb_l30 })).filter((d) => d.time && d.value != null),
      };

      const rsiSeries = rawBars.map((b, idx) => ({ time: validCandles[idx]?.time, value: b.rsi })).filter((d) => d.time && d.value != null);
      const wprSeries = rawBars.map((b, idx) => ({ time: validCandles[idx]?.time, value: b.wpr })).filter((d) => d.time && d.value != null);

      const lastBar = rawBars[rawBars.length - 1] || {};
      const pivots = {
        classic: {
          P: lastBar.p_c,
          R1: lastBar.cr1,
          S1: lastBar.cs1,
          R2: lastBar.cr2,
          S2: lastBar.cs2,
          R3: lastBar.cr3,
          S3: lastBar.cs3,
        },
        fibonacci: {
          P: lastBar.p_f,
          R1: lastBar.fr1,
          S1: lastBar.fs1,
          R2: lastBar.fr2,
          S2: lastBar.fs2,
        },
      };

      const { zones, sweeps, stats } = detectLiquidity(validCandles);

      return {
        symbol,
        timeframe: tf,
        candles: validCandles,
        lastPrice: validCandles[validCandles.length - 1]?.close || 24850.0,
        zones,
        sweeps,
        stats,
        ema9,
        ema21,
        ema58,
        bb,
        rsiSeries,
        wprSeries,
        pivots,
      };
    }

    // 2. If live market data or simulated market data is used
    let base;
    if (liveBars) {
      const { zones, sweeps, stats } = detectLiquidity(liveBars.candles);
      base = {
        symbol,
        timeframe: tf,
        candles: liveBars.candles,
        lastPrice: liveBars.candles[liveBars.candles.length - 1].close,
        zones,
        sweeps,
        stats,
      };
    } else {
      base = generateMarket(symbol, tf);
    }

    // Dynamic calculations for all indicators
    const candles = base.candles;
    const ema9 = calculateEMA(candles, 9);
    const ema21 = calculateEMA(candles, 21);
    const ema58 = calculateEMA(candles, 58);
    const bb = calculateBollingerBands(candles, 20);
    const rsiSeries = calculateRSI(candles, 14);
    const wprSeries = calculateWilliamsR(candles, 14);
    const atr = calculateATR(candles, 14);

    const atrMap = {};
    atr.forEach((a) => { atrMap[a.time] = a.value; });
    const enrichedCandles = classifyBRCCandles(candles, atrMap);

    const high20 = Math.max(...candles.slice(-20).map((c) => c.high));
    const low20 = Math.min(...candles.slice(-20).map((c) => c.low));
    const closeLast = candles[candles.length - 1].close;
    const pivots = calculateRegionPivots(high20, low20, closeLast);

    return {
      ...base,
      candles: enrichedCandles,
      ema9,
      ema21,
      ema58,
      bb,
      rsiSeries,
      wprSeries,
      pivots,
    };
  }, [symbol, tf, niftyFullData, localDatasets, liveBars]);

  const instrument = instrumentBySymbol[symbol];
  const isFav = favorites.includes(symbol);

  useEffect(() => {
    setSelected(null);
  }, [symbol, tf]);

  return (
    <div className="min-h-screen overflow-x-clip bg-[#06080C] text-slate-200" data-testid="liquidity-page">
      <Header />
      <main className="pt-[72px]">
        <div className="mx-auto max-w-[1540px] px-4 py-8 sm:px-6 lg:px-8">
          {/* Top Banner / Title */}
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-mono text-xs uppercase tracking-[0.25em] text-amber-500">
                    Terminal preview · Institutional Quantitative Engine
                  </p>
                  <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-amber-400 font-semibold">
                    v2.4
                  </span>
                </div>
                <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  Liquidity Zones & Quantitative Visualizer
                </h1>
                <p className="mt-1.5 max-w-2xl text-xs sm:text-sm leading-relaxed text-slate-400">
                  Buy-side and sell-side pools, sweep events, NIFTY 50 historical datasets, Charles Dow Theory blocks,
                  Williams %R, BRC volatility expansion, Bollinger Bands & Interactive Drawing Tools.
                </p>
              </div>
              <div className="flex items-center gap-3">
                {/* Historical Data Download Trigger Button */}
                <button
                  data-testid="historical-data-download-button"
                  onClick={() => setHistModalOpen(true)}
                  className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-500/20 to-amber-500/10 px-4 py-2 font-mono text-xs font-semibold text-amber-300 transition-all hover:bg-amber-500/30 hover:border-amber-500 shadow-lg shadow-amber-500/10"
                >
                  <Download className="h-4 w-4" />
                  Historical Data
                </button>
                <FeedBadge state={feedState} testId="terminal-feed-badge" />
              </div>
            </div>
          </Reveal>

          {/* Unified Controls & Tools Toolbar */}
          <Reveal delay={0.05} className="mt-6">
            <div className="panel-glass flex flex-wrap items-center gap-3 rounded-2xl p-3.5" data-testid="controls-bar">
              {/* Instrument Selector */}
              <div className="flex items-center gap-1.5">
                <button
                  data-testid="instrument-selector-open"
                  onClick={() => setSelectorOpen(true)}
                  className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#0B0F17] px-3.5 py-2 transition-colors hover:border-amber-500/40"
                  aria-haspopup="dialog"
                >
                  <span className="font-ticker text-sm font-semibold text-white">{symbol}</span>
                  {instrument && (
                    <span className="hidden font-mono text-[9px] uppercase tracking-[0.14em] text-slate-500 sm:block">
                      {CATEGORY_LABELS[instrument.category]} · {instrument.exchange}
                    </span>
                  )}
                  <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                </button>
                <button
                  data-testid="instrument-favorite-toggle"
                  onClick={() => toggleFavorite(symbol)}
                  aria-label={isFav ? `Remove ${symbol} from favorites` : `Add ${symbol} to favorites`}
                  aria-pressed={isFav}
                  className="rounded-xl border border-white/10 bg-[#0B0F17] p-2 transition-colors hover:border-amber-500/40"
                >
                  <Star className={`h-4 w-4 ${isFav ? "fill-amber-400 text-amber-400" : "text-slate-500"}`} />
                </button>
              </div>

              {/* Timeframes */}
              <div className="flex flex-wrap gap-1" role="group" aria-label="Timeframe">
                {TIMEFRAMES.map((t) => (
                  <button
                    key={t}
                    data-testid={`tf-${t}`}
                    onClick={() => setTf(t)}
                    aria-pressed={tf === t}
                    className={`rounded-lg px-2.5 py-1.5 font-tickermono text-xs transition-all duration-200 ${
                      tf === t
                        ? "bg-amber-500/[0.14] text-amber-300 ring-1 ring-inset ring-amber-500/40"
                        : "text-slate-500 hover:bg-white/[0.04] hover:text-slate-300"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="hidden h-5 w-[1px] bg-white/[0.08] sm:block" />

              {/* Indicators Library Button */}
              <button
                data-testid="indicator-library-btn"
                onClick={() => setIndModalOpen(true)}
                className="flex items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 font-mono text-[11px] font-medium text-cyan-300 transition-colors hover:bg-cyan-500/20 hover:border-cyan-500/50"
              >
                <Sliders className="h-3.5 w-3.5" />
                fx Indicators
              </button>

              {/* AI Intelligence Model Button */}
              <button
                data-testid="ai-intelligence-btn"
                onClick={() => setAnalyticsModalOpen(true)}
                className="flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 font-mono text-[11px] font-semibold text-emerald-400 transition-all hover:bg-emerald-500/20 hover:border-emerald-500/60 shadow-[0_0_12px_rgba(16,185,129,0.12)]"
              >
                <Zap className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
                AI Intelligence
              </button>

              {/* Section 6 Checklist Button */}
              <button
                data-testid="ict-checklist-btn"
                onClick={() => setChecklistModalOpen(true)}
                className="hidden sm:flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 font-mono text-[11px] font-semibold text-amber-300 transition-colors hover:bg-amber-500/20 hover:border-amber-500/50"
              >
                <Compass className="h-3.5 w-3.5 text-amber-400" />
                4-Behavior Checklist
              </button>

              {/* Quick Indicator Chips */}
              <div className="hidden lg:flex items-center gap-1.5">
                <button
                  data-testid="toggle-killzones-chip"
                  onClick={() => setIndConfig((c) => ({ ...c, showIctKillzones: !c.showIctKillzones }))}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-all ${
                    indConfig.showIctKillzones
                      ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-300 shadow-[0_0_10px_rgba(6,182,212,0.25)]"
                      : "border-white/10 text-slate-500 hover:text-slate-300"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${indConfig.showIctKillzones ? "bg-cyan-400 shadow-[0_0_6px_#06B6D4]" : "bg-slate-600"}`} />
                  ICT Killzones
                </button>
                <button
                  onClick={() => setIndConfig((c) => ({ ...c, showBrcBars: !c.showBrcBars }))}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-all ${
                    indConfig.showBrcBars
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                      : "border-white/10 text-slate-500 hover:text-slate-300"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${indConfig.showBrcBars ? "bg-emerald-400" : "bg-slate-600"}`} />
                  BRC Bars
                </button>
                <button
                  onClick={() => setIndConfig((c) => ({ ...c, showClassicPivots: !c.showClassicPivots }))}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-all ${
                    indConfig.showClassicPivots
                      ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                      : "border-white/10 text-slate-500 hover:text-slate-300"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${indConfig.showClassicPivots ? "bg-amber-400" : "bg-slate-600"}`} />
                  Pivots
                </button>
                <button
                  onClick={() => setIndConfig((c) => ({ ...c, showEma58: !c.showEma58 }))}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-all ${
                    indConfig.showEma58
                      ? "border-purple-500/40 bg-purple-500/10 text-purple-300"
                      : "border-white/10 text-slate-500 hover:text-slate-300"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${indConfig.showEma58 ? "bg-purple-400" : "bg-slate-600"}`} />
                  EMA 58
                </button>
                <button
                  onClick={() => setIndConfig((c) => ({ ...c, showRsiPane: !c.showRsiPane }))}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-all ${
                    indConfig.showRsiPane
                      ? "border-indigo-500/40 bg-indigo-500/10 text-indigo-300"
                      : "border-white/10 text-slate-500 hover:text-slate-300"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${indConfig.showRsiPane ? "bg-indigo-400" : "bg-slate-600"}`} />
                  RSI
                </button>
                <button
                  onClick={() => setIndConfig((c) => ({ ...c, showWprPane: !c.showWprPane }))}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-all ${
                    indConfig.showWprPane
                      ? "border-sky-500/40 bg-sky-500/10 text-sky-300"
                      : "border-white/10 text-slate-500 hover:text-slate-300"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${indConfig.showWprPane ? "bg-sky-400" : "bg-slate-600"}`} />
                  Williams %R
                </button>
              </div>

              {/* Right Side: Toggles & Reset */}
              <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
                <Toggle label="BSL" active={showBSL} onClick={() => setShowBSL((v) => !v)} testId="toggle-bsl" />
                <Toggle label="SSL" active={showSSL} onClick={() => setShowSSL((v) => !v)} testId="toggle-ssl" />
                <Toggle label="Sweeps" active={showSweeps} onClick={() => setShowSweeps((v) => !v)} testId="toggle-sweeps" />
                <button
                  data-testid="chart-reset"
                  onClick={() => chartApi.current?.reset()}
                  className="flex items-center gap-1 rounded-full border border-white/10 px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-slate-400 transition-colors hover:border-amber-500/30 hover:text-amber-300"
                >
                  <RotateCcw className="h-3 w-3" /> Reset
                </button>
              </div>
            </div>
          </Reveal>

          {/* Main Grid: Left Tools + Chart + Right Side Panels */}
          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
            {/* Chart Area with Docked Left Drawing Rail */}
            <div className="space-y-4">
              <Reveal delay={0.08}>
                <div className="panel-glass glow-amber relative rounded-2xl p-3 sm:p-4" data-testid="chart-panel">
                  {/* Chart Header Bar */}
                  <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-white/[0.07] pb-2.5">
                    <span className="font-ticker text-sm font-semibold text-white" data-testid="chart-symbol">
                      {symbol}
                    </span>
                    {instrument && (
                      <span className="text-xs text-slate-500">{instrument.name}</span>
                    )}
                    <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400">
                      {tf} · {symbol === "NIFTY 50" ? "5-Year Historical Feed" : feedState === "simulated" ? "Simulated feed" : "Live feed"}
                    </span>

                    {/* Active indicators tags with Delete buttons */}
                    <div className="hidden sm:flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-wider text-slate-400">
                      {indConfig.showEma9 && (
                        <span className="flex items-center gap-1 rounded bg-cyan-500/10 border border-cyan-500/20 px-1.5 py-0.5 text-cyan-300">
                          EMA9 <button onClick={() => handleDeleteIndicator("showEma9")} title="Delete EMA9 from chart" className="text-slate-500 hover:text-rose-400 font-bold ml-0.5">×</button>
                        </span>
                      )}
                      {indConfig.showEma21 && (
                        <span className="flex items-center gap-1 rounded bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 text-amber-300">
                          EMA21 <button onClick={() => handleDeleteIndicator("showEma21")} title="Delete EMA21 from chart" className="text-slate-500 hover:text-rose-400 font-bold ml-0.5">×</button>
                        </span>
                      )}
                      {indConfig.showEma58 && (
                        <span className="flex items-center gap-1 rounded bg-purple-500/10 border border-purple-500/20 px-1.5 py-0.5 text-purple-300">
                          EMA58 <button onClick={() => handleDeleteIndicator("showEma58")} title="Delete EMA58 from chart" className="text-slate-500 hover:text-rose-400 font-bold ml-0.5">×</button>
                        </span>
                      )}
                      {indConfig.showBb25 && (
                        <span className="flex items-center gap-1 rounded bg-sky-500/10 border border-sky-500/20 px-1.5 py-0.5 text-sky-300">
                          BB 2.5σ <button onClick={() => handleDeleteIndicator("showBb25")} title="Delete BB 2.5σ from chart" className="text-slate-500 hover:text-rose-400 font-bold ml-0.5">×</button>
                        </span>
                      )}
                      {indConfig.showBb30 && (
                        <span className="flex items-center gap-1 rounded bg-blue-500/10 border border-blue-500/20 px-1.5 py-0.5 text-blue-300">
                          BB 3.0σ <button onClick={() => handleDeleteIndicator("showBb30")} title="Delete BB 3.0σ from chart" className="text-slate-500 hover:text-rose-400 font-bold ml-0.5">×</button>
                        </span>
                      )}
                      {indConfig.showBrcBars && (
                        <span className="flex items-center gap-1 rounded bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 text-emerald-300">
                          BRC <button onClick={() => handleDeleteIndicator("showBrcBars")} title="Delete BRC from chart" className="text-slate-500 hover:text-rose-400 font-bold ml-0.5">×</button>
                        </span>
                      )}
                      {indConfig.showClassicPivots && (
                        <span className="flex items-center gap-1 rounded bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 text-amber-300">
                          Pivots <button onClick={() => handleDeleteIndicator("showClassicPivots")} title="Delete Pivots from chart" className="text-slate-500 hover:text-rose-400 font-bold ml-0.5">×</button>
                        </span>
                      )}
                      {indConfig.showFibPivots && (
                        <span className="flex items-center gap-1 rounded bg-yellow-500/10 border border-yellow-500/20 px-1.5 py-0.5 text-yellow-300">
                          Fib <button onClick={() => handleDeleteIndicator("showFibPivots")} title="Delete Fib Pivots" className="text-slate-500 hover:text-rose-400 font-bold ml-0.5">×</button>
                        </span>
                      )}
                      {indConfig.showIctKillzones && (
                        <span className="flex items-center gap-1 rounded bg-cyan-500/10 border border-cyan-500/20 px-1.5 py-0.5 text-cyan-300">
                          ICT KZ <button onClick={() => handleDeleteIndicator("showIctKillzones")} title="Delete ICT Killzones from chart" className="text-slate-500 hover:text-rose-400 font-bold ml-0.5">×</button>
                        </span>
                      )}
                      {indConfig.showRsiPane && (
                        <span className="flex items-center gap-1 rounded bg-indigo-500/10 border border-indigo-500/20 px-1.5 py-0.5 text-indigo-300">
                          RSI <button onClick={() => handleDeleteIndicator("showRsiPane")} title="Delete RSI from chart" className="text-slate-500 hover:text-rose-400 font-bold ml-0.5">×</button>
                        </span>
                      )}
                      {indConfig.showWprPane && (
                        <span className="flex items-center gap-1 rounded bg-sky-500/10 border border-sky-500/20 px-1.5 py-0.5 text-sky-300">
                          W%R <button onClick={() => handleDeleteIndicator("showWprPane")} title="Delete Williams %R from chart" className="text-slate-500 hover:text-rose-400 font-bold ml-0.5">×</button>
                        </span>
                      )}
                    </div>

                    <span className="ml-auto flex items-center gap-3 font-mono text-[9px] uppercase tracking-[0.12em] text-slate-500">
                      <span className="flex items-center gap-1">
                        <span className="h-2 w-2 rounded-sm bg-amber-500/70" /> BSL
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="h-2 w-2 rounded-sm bg-sky-400/70" /> SSL
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="text-amber-500">▼</span> Sweep
                      </span>
                    </span>
                  </div>

                  {/* Main Chart + Floating Elements */}
                  <div className="relative flex gap-2">
                    {/* Drawing Rail */}
                    <div className="shrink-0">
                      <DrawingRail
                        activeTool={activeTool}
                        onSelectTool={setActiveTool}
                        magnetActive={magnetActive}
                        onToggleMagnet={() => setMagnetActive((m) => !m)}
                        onClearDrawings={() => setDrawings([])}
                        onZoomIn={() => chartApi.current?.zoomIn()}
                        onZoomOut={() => chartApi.current?.zoomOut()}
                        onResetZoom={() => chartApi.current?.reset()}
                        onTakeSnapshot={() => chartApi.current?.takeSnapshot?.(symbol)}
                        drawingCount={drawings.length}
                      />
                    </div>

                    {/* Chart Canvas Area */}
                    <div className="relative h-[440px] sm:h-[500px] lg:h-[550px] flex-1 overflow-hidden rounded-xl bg-[#070A10]">
                      <LiquidityChart
                        data={data}
                        showBSL={showBSL}
                        showSSL={showSSL}
                        showSweeps={showSweeps}
                        selectedZone={selected}
                        onSelectZone={setSelected}
                        apiRef={chartApi}
                        indConfig={indConfig}
                        activeTool={activeTool}
                        onSelectTool={setActiveTool}
                        magnetActive={magnetActive}
                        drawings={drawings}
                        onUpdateDrawings={setDrawings}
                        onSelectRegionPivots={setRegionPivotsBox}
                        onOpenDrawingSettings={(drw) => {
                          setEditingDrawing(drw);
                          setIsDrawingSettingsOpen(true);
                        }}
                        onDeleteDrawing={(id) => {
                          setDrawings((prev) => prev.filter((d) => d.id !== id));
                        }}
                        onDeleteIndicator={handleDeleteIndicator}
                        onOpenIndicatorSettings={() => setIndModalOpen(true)}
                        onClearAllIndicators={handleClearAllIndicators}
                      />

                      {/* Region Pivots Floating Analysis Card */}
                      {regionPivotsBox && (
                        <RegionPivotsCard
                          box={regionPivotsBox}
                          onClose={() => setRegionPivotsBox(null)}
                          symbol={symbol}
                        />
                      )}
                    </div>
                  </div>

                  {/* Sub-Chart Panes: RSI & Williams %R */}
                  {indConfig.showRsiPane && data.rsiSeries && (
                    <SubChartPane
                      type="rsi"
                      data={data.rsiSeries}
                      title="RSI (14-Period Close)"
                      onClose={() => setIndConfig((c) => ({ ...c, showRsiPane: false }))}
                    />
                  )}
                  {indConfig.showWprPane && data.wprSeries && (
                    <SubChartPane
                      type="wpr"
                      data={data.wprSeries}
                      title="Williams %R (14-Period Momentum)"
                      onClose={() => setIndConfig((c) => ({ ...c, showWprPane: false }))}
                    />
                  )}
                </div>
              </Reveal>

              {/* Bottom Tapes & Statistics */}
              <div className="grid gap-4 sm:grid-cols-2">
                <Reveal delay={0.12}>
                  <TapePanel sweeps={data.sweeps} symbol={symbol} />
                </Reveal>
                <Reveal delay={0.16}>
                  <StatsPanel stats={data.stats} symbol={symbol} />
                </Reveal>
              </div>
            </div>

            {/* Right Side Panels */}
            <div className="space-y-4">
              {/* ICT AI Stop-Hunt Intelligence Panel */}
              <Reveal delay={0.06}>
                <IctAiIntelligencePanel
                  symbol={symbol}
                  currentPrice={data.lastPrice}
                  atr={data.candles?.[data.candles.length - 1]?.atr || 55.0}
                  checklistData={ictData?.checklists || {}}
                  predictionData={ictData?.predictions || {}}
                  onOpenChecklist={() => setChecklistModalOpen(true)}
                  onOpenAnalytics={() => setAnalyticsModalOpen(true)}
                />
              </Reveal>

              <Reveal delay={0.1}>
                <PoolsPanel zones={data.zones} symbol={symbol} selected={selected} onSelect={setSelected} />
              </Reveal>
              <Reveal delay={0.14}>
                <DetailsPanel zone={selected} symbol={symbol} />
              </Reveal>
            </div>
          </div>

          {/* Footer Disclaimer */}
          <p className="mt-8 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4 text-[11px] leading-relaxed text-slate-600">
            {symbol === "NIFTY 50"
              ? "NIFTY 50 candlestick bars, indicators (EMAs, Bollinger Bands, RSI, Williams %R, Daily Pivots, BRC classifications) are derived from the official 5-year historical dataset (2021–2026). All data complies with NSE 09:15–15:30 IST session framework."
              : feedState === "simulated"
                ? "All candles, zones, sweeps and statistics on this page are generated by the LiquidityLens simulated market engine for design preview. Nothing here is live market data, and no displayed zone or signal guarantees any market move."
                : "Candles are sourced from the live provider feed for this instrument; liquidity zones, sweep events and statistics are derived from that data. No displayed zone or signal guarantees any market move."}
          </p>
        </div>
      </main>
      <Footer />

      {/* Instrument Selector Modal */}
      <InstrumentSelector
        open={selectorOpen}
        onClose={() => setSelectorOpen(false)}
        onSelect={setSymbol}
        testIdPrefix="selector"
      />

      {/* Historical Data Download Center Modal */}
      <HistoricalDataModal
        open={histModalOpen}
        onClose={() => setHistModalOpen(false)}
        currentTf={tf}
        niftyData={niftyFullData}
      />

      {/* Indicator Library & Settings Modal */}
      <IndicatorLibraryModal
        open={indModalOpen}
        onClose={() => setIndModalOpen(false)}
        config={indConfig}
        onChangeConfig={setIndConfig}
        onClearAll={handleClearAllIndicators}
        onResetDefaults={() =>
          setIndConfig({
            showEma9: false,
            showEma21: false,
            showEma58: false,
            showBb25: false,
            showBb30: false,
            showBrcBars: false,
            showBrcLabels: false,
            showClassicPivots: false,
            showFibPivots: false,
            showRsiPane: false,
            showWprPane: false,
            showIctKillzones: true,
          })
        }
      />

      {/* Drawing Settings Modal (Opened on Double-Tap / Double-Click / Quick Menu) */}
      <DrawingSettingsModal
        drawing={editingDrawing}
        isOpen={isDrawingSettingsOpen}
        onClose={() => {
          setIsDrawingSettingsOpen(false);
          setEditingDrawing(null);
        }}
        onSave={(updated) => {
          setDrawings((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
        }}
        onDelete={(id) => {
          setDrawings((prev) => prev.filter((d) => d.id !== id));
        }}
        onClone={(d) => {
          const clone = {
            ...d,
            id: `${d.type}-${Date.now()}`,
            p1: d.p1 * 1.002,
            p2: d.p2 ? d.p2 * 1.002 : d.p2,
            label: d.label ? `${d.label} (copy)` : "",
          };
          setDrawings((prev) => [...prev, clone]);
        }}
      />

      {/* Section 6 Liquidity Points & 4-Behavior Checklist Modal */}
      <IctChecklistModal
        open={checklistModalOpen}
        onClose={() => setChecklistModalOpen(false)}
        symbol={symbol}
        checklistData={ictData?.checklists || {}}
      />

      {/* ICT AI Model Evaluation & Backtest Analytics Modal */}
      <IctModelAnalyticsModal
        open={analyticsModalOpen}
        onClose={() => setAnalyticsModalOpen(false)}
        metaData={ictData?.meta || {}}
        backtestData={ictData?.backtest || {}}
      />
    </div>
  );
}
