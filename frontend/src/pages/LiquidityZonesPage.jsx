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
  Minimize2,
  Zap,
  Compass,
  Play,
  Pause,
  SkipForward,
  Rewind,
  ChevronsRight,
  CandlestickChart,
  Database,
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
  calculateSMA,
  calculateVWAP,
  calculateMACD,
  calculateBollingerBands,
  calculateRSI,
  calculateWilliamsR,
  calculateATR,
  classifyBRCCandles,
  calculateRegionPivots,
} from "@/lib/indicators";

const ORIGINAL_QUICK_ASSETS = [
  { symbol: "NIFTY 50", label: "NIFTY 50", tag: "NSE" },
  { symbol: "XAU/USD", label: "GOLD", tag: "XAU/USD" },
  { symbol: "XAG/USD", label: "SILVER", tag: "XAG/USD" },
  { symbol: "BTC/USD", label: "BTC/USD", tag: "CRYPTO" },
  { symbol: "ETH/USD", label: "ETH/USD", tag: "CRYPTO" },
];

const CHART_TYPES = [
  { id: "candles", label: "Candles" },
  { id: "hollow", label: "Hollow Candles" },
  { id: "heikin", label: "Heikin Ashi" },
  { id: "bars", label: "OHLC Bars" },
  { id: "line", label: "Line" },
  { id: "area", label: "Area" },
  { id: "baseline", label: "Baseline" },
];

const ORIGINAL_SYMBOLS_SET = new Set([
  "NIFTY 50",
  "BTC/USD",
  "BTCUSDT",
  "ETH/USD",
  "ETHUSDT",
  "XAU/USD",
  "XAUUSD",
  "GOLD",
  "XAG/USD",
  "XAGUSD",
  "SILVER",
]);

const HISTORY_KEY_MAP = {
  "NIFTY 50": "NIFTY 50",
  "XAU/USD": "XAU/USD",
  XAUUSD: "XAU/USD",
  GOLD: "XAU/USD",
  "XAG/USD": "XAG/USD",
  XAGUSD: "XAG/USD",
  SILVER: "XAG/USD",
  "BTC/USD": "BTC/USD",
  BTCUSDT: "BTC/USD",
  "ETH/USD": "ETH/USD",
  ETHUSDT: "ETH/USD",
};

const EMPTY_ARR = [];
const EMPTY_BB = { basis: EMPTY_ARR, u25: EMPTY_ARR, l25: EMPTY_ARR, u30: EMPTY_ARR, l30: EMPTY_ARR };

function sliceUpToTime(arr, maxTime) {
  if (!arr || arr.length === 0) return EMPTY_ARR;
  let lo = 0;
  let hi = arr.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid].time <= maxTime) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans >= 0 ? arr.slice(0, ans + 1) : EMPTY_ARR;
}

function getDateKey(t) {
  if (typeof t === "string") return t.slice(0, 10);
  if (typeof t === "number") return new Date(t * 1000).toISOString().slice(0, 10);
  return "";
}

function computeLastCompletedDayPivots(candles) {
  if (!candles || candles.length === 0) return null;
  const lastIdx = candles.length - 1;
  const latestDay = getDateKey(candles[lastIdx].time);
  let targetDay = latestDay;
  let end = lastIdx;
  if (typeof candles[lastIdx].time === "number") {
    let i = lastIdx;
    while (i >= 0 && getDateKey(candles[i].time) === latestDay) i--;
    if (i >= 0) {
      targetDay = getDateKey(candles[i].time);
      end = i;
    }
  }
  let high = -Infinity;
  let low = Infinity;
  let close = candles[end].close;
  let open = candles[end].open;
  for (let i = end; i >= 0 && i >= end - 2000; i--) {
    if (getDateKey(candles[i].time) !== targetDay) break;
    if (candles[i].high > high) high = candles[i].high;
    if (candles[i].low < low) low = candles[i].low;
    open = candles[i].open;
  }
  if (!isFinite(high) || !isFinite(low)) return null;
  return calculateRegionPivots(high, low, close, open);
}

const TF_BARS_PRESETS = {
  "1m": { "1D": 390, "5D": 1950, "1M": 8500, "3M": 25000, "1Y": 100000, "5Y": 550000 },
  "5m": { "1D": 78, "5D": 390, "1M": 1700, "3M": 5000, "1Y": 20000, "5Y": 110000 },
  "15m": { "1D": 30, "5D": 140, "1M": 600, "3M": 1800, "1Y": 7200, "5Y": 36500 },
  "30m": { "1D": 16, "5D": 75, "1M": 320, "3M": 960, "1Y": 3800, "5Y": 19000 },
  "1H": { "1D": 8, "5D": 40, "1M": 170, "3M": 500, "1Y": 2000, "5Y": 10200 },
  "4H": { "1D": 6, "5D": 25, "1M": 90, "3M": 270, "1Y": 1080, "5Y": 5400 },
  "1D": { "1D": 5, "5D": 10, "1M": 22, "3M": 66, "1Y": 252, "5Y": 1500 },
};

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

  // Shared bidirectional pane synchronization & live hover timestamp
  const syncRef = useRef({
    panes: new Map(),
    isSyncingRange: false,
    isSyncingCrosshair: false,
    lastRange: null,
    onMainRedraw: null,
  });
  const [hoverTime, setHoverTime] = useState(null);

  // TradingView Terminal Preferences & State
  const [chartType, setChartType] = useState("candles");
  const [scaleMode, setScaleMode] = useState("normal"); // normal | log | pct
  const [autoScale, setAutoScale] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isDashboardFullscreen, setIsDashboardFullscreen] = useState(false);
  const dashboardRef = useRef(null);
  const [utcNow, setUtcNow] = useState(() => new Date().toISOString().slice(11, 19));

  // Sync browser native Fullscreen API with Dashboard Fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsDashboardFullscreen(false);
      } else if (document.fullscreenElement === dashboardRef.current) {
        setIsDashboardFullscreen(true);
      }
    };
    const onEsc = (e) => {
      if (e.key === "Escape") {
        if (isFullscreen) setIsFullscreen(false);
        else if (isDashboardFullscreen && !document.fullscreenElement) setIsDashboardFullscreen(false);
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    window.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      window.removeEventListener("keydown", onEsc);
    };
  }, [isFullscreen, isDashboardFullscreen]);

  const toggleDashboardFullscreen = useCallback(async () => {
    const next = !isDashboardFullscreen;
    setIsFullscreen(false);
    setIsDashboardFullscreen(next);
    try {
      if (next && dashboardRef.current?.requestFullscreen) {
        await dashboardRef.current.requestFullscreen();
      } else if (!next && document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Fallback CSS full-viewport mode remains active automatically
    }
  }, [isDashboardFullscreen]);

  // Bar Replay State
  const [isPickingReplay, setIsPickingReplay] = useState(false);
  const [replayIndex, setReplayIndex] = useState(null);
  const [replayPlaying, setReplayPlaying] = useState(false);
  const [replaySpeed, setReplaySpeed] = useState(1);

  // Drawing tools state (with persistent localStorage + Undo/Redo)
  const [activeTool, setActiveTool] = useState("cross");
  const [magnetActive, setMagnetActive] = useState(false);
  const [lockDrawings, setLockDrawings] = useState(false);
  const [hideDrawings, setHideDrawings] = useState(false);
  const [drawings, setDrawingsState] = useState([]);
  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const [editingDrawing, setEditingDrawing] = useState(null);
  const [isDrawingSettingsOpen, setIsDrawingSettingsOpen] = useState(false);

  // Load saved drawings per symbol
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(`ll-drawings-v1-${symbol}`) || "[]");
      setDrawingsState(Array.isArray(saved) ? saved : []);
    } catch {
      setDrawingsState([]);
    }
    setUndoStack([]);
    setRedoStack([]);
  }, [symbol]);

  const setDrawings = useCallback(
    (updater) => {
      setDrawingsState((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        setUndoStack((u) => [...u.slice(-29), prev]);
        setRedoStack([]);
        try {
          localStorage.setItem(`ll-drawings-v1-${symbol}`, JSON.stringify(next));
        } catch (_) {}
        return next;
      });
    },
    [symbol]
  );

  const handleUndoDrawing = useCallback(() => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, drawings]);
    setDrawingsState(prev);
    try {
      localStorage.setItem(`ll-drawings-v1-${symbol}`, JSON.stringify(prev));
    } catch (_) {}
  }, [undoStack, drawings, symbol]);

  const handleRedoDrawing = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, drawings]);
    setDrawingsState(next);
    try {
      localStorage.setItem(`ll-drawings-v1-${symbol}`, JSON.stringify(next));
    } catch (_) {}
  }, [redoStack, drawings, symbol]);

  // Ctrl+Z / Ctrl+Y keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedoDrawing();
        else handleUndoDrawing();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedoDrawing();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleUndoDrawing, handleRedoDrawing]);

  // Live UTC Clock
  useEffect(() => {
    const id = setInterval(() => {
      setUtcNow(new Date().toISOString().slice(11, 19));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // Technical Indicators Configuration
  const [indConfig, setIndConfig] = useState({
    showEma9: false,
    showEma21: false,
    showEma58: false,
    showSma50: false,
    showSma200: false,
    showVwap: false,
    showVolume: true,
    showBb25: false,
    showBb30: false,
    showBrcBars: false,
    showBrcLabels: false,
    showClassicPivots: false,
    showFibPivots: false,
    showRsiPane: false,
    showWprPane: false,
    showMacdPane: false,
    showIctKillzones: true,
  });

  // Multi-Year Chunked Historical Datasets cache (NIFTY 50, XAU/USD, XAG/USD, BTC/USD, ETH/USD)
  const [historyManifest, setHistoryManifest] = useState(null);
  const [activeHistory, setActiveHistory] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const historyCacheRef = useRef(new Map());
  const [niftyFullData, setNiftyFullData] = useState(null);
  const [liveBars, setLiveBars] = useState(null);
  const [feedState, setFeedState] = useState("loading");

  const effectiveIndConfig = useMemo(
    () => (symbol === "NIFTY 50" ? { ...indConfig, showVolume: false } : indConfig),
    [indConfig, symbol]
  );

  // Load history manifest and ICT intelligence data once on mount
  useEffect(() => {
    const base = `${process.env.PUBLIC_URL || "."}/data`;
    fetch(`${base}/history/manifest.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((m) => setHistoryManifest(m))
      .catch((err) => console.log("History manifest fetch:", err));

    fetch(`${base}/ict_intelligence_data.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => setIctData(d))
      .catch((err) => console.log("ICT intelligence data fetch:", err));
  }, []);

  // Lazy-load downloadable NIFTY JSON package only when Historical Data modal opens
  useEffect(() => {
    if (!histModalOpen || niftyFullData) return;
    const base = `${process.env.PUBLIC_URL || "."}/data`;
    fetch(`${base}/nifty50_full_data.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => setNiftyFullData(d))
      .catch((err) => console.log("NIFTY download package fetch:", err));
  }, [histModalOpen, niftyFullData]);

  // Lazy-load 5-year chunked historical dataset for the selected instrument + timeframe
  useEffect(() => {
    const historyKey = HISTORY_KEY_MAP[symbol];
    if (!historyKey) return;
    if (!historyManifest) {
      setFeedState("loading");
      return;
    }

    const instMeta = historyManifest[historyKey];
    const resolvedTf = instMeta?.timeframes?.[tf]
      ? tf
      : instMeta?.timeframes?.["15m"]
      ? "15m"
      : "1D";
    const tfMeta = instMeta?.timeframes?.[resolvedTf];
    if (!tfMeta?.files?.length) return;

    const cacheKey = `${historyKey}|${resolvedTf}`;
    const cached = historyCacheRef.current.get(cacheKey);
    if (cached) {
      setActiveHistory({ historyKey, tf: resolvedTf, candles: cached, meta: tfMeta });
      setHistoryLoading(false);
      setFeedState("live");
      return;
    }

    let dead = false;
    setHistoryLoading(true);
    setFeedState("loading");
    const base = `${process.env.PUBLIC_URL || "."}/data/history`;

    Promise.all(
      tfMeta.files.map((filePath) =>
        fetch(`${base}/${filePath}`).then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      )
    )
      .then((chunks) => {
        if (dead) return;
        const hasVol = instMeta.hasVolume !== false && historyKey !== "NIFTY 50";
        const candles = [];
        let prevTime = null;
        for (let cIdx = 0; cIdx < chunks.length; cIdx++) {
          const rows = chunks[cIdx];
          for (let i = 0; i < rows.length; i++) {
            const r = rows[i];
            const t = r[0];
            if (t == null || t === prevTime) continue;
            if (typeof t === "number" && typeof prevTime === "number" && t <= prevTime) continue;
            prevTime = t;
            candles.push({
              time: t,
              open: r[1],
              high: r[2],
              low: r[3],
              close: r[4],
              volume: hasVol ? r[5] || 0 : 0,
            });
          }
        }
        // Keep up to 6 TF chunks in LRU cache to bound browser memory
        if (historyCacheRef.current.size >= 6) {
          const oldestKey = historyCacheRef.current.keys().next().value;
          if (oldestKey) historyCacheRef.current.delete(oldestKey);
        }
        historyCacheRef.current.set(cacheKey, candles);
        setActiveHistory({ historyKey, tf: resolvedTf, candles, meta: tfMeta });
        setHistoryLoading(false);
        setFeedState("live");
      })
      .catch((err) => {
        if (!dead) {
          console.log(`History chunk fetch failed (${cacheKey}):`, err);
          setHistoryLoading(false);
        }
      });

    return () => {
      dead = true;
    };
  }, [symbol, tf, historyManifest]);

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
      showSma50: false,
      showSma200: false,
      showVwap: false,
      showVolume: false,
      showBb25: false,
      showBb30: false,
      showBrcBars: false,
      showBrcLabels: false,
      showClassicPivots: false,
      showFibPivots: false,
      showRsiPane: false,
      showWprPane: false,
      showMacdPane: false,
      showIctKillzones: false,
    });
  }, []);

  // Fetch live candles if not using local datasets
  useEffect(() => {
    if (ORIGINAL_SYMBOLS_SET.has(symbol)) {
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

  // Base Market Candles & Liquidity Detection (fast even on 500k+ 1m candles)
  const baseData = useMemo(() => {
    const historyKey = HISTORY_KEY_MAP[symbol];
    if (historyKey && activeHistory && activeHistory.historyKey === historyKey && activeHistory.candles?.length) {
      const candles = activeHistory.candles;
      const { zones, sweeps, stats } = detectLiquidity(candles);
      const pivots = computeLastCompletedDayPivots(candles);
      const tailSlice = candles.slice(-100);
      const tailAtr = tailSlice.length > 15 ? calculateATR(tailSlice, 14) : EMPTY_ARR;
      const latestAtr = tailAtr[tailAtr.length - 1]?.value || 55.0;

      return {
        symbol,
        timeframe: activeHistory.tf,
        requestedTf: tf,
        isOriginal: true,
        historyMeta: activeHistory.meta,
        candles,
        lastPrice: candles[candles.length - 1]?.close || 0,
        latestAtr,
        zones,
        sweeps,
        stats,
        pivots,
      };
    }

    // Live API feed or simulated engine for other symbols (or brief placeholder while chunk loads)
    let base;
    if (!historyKey && liveBars) {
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

    const candles = base.candles;
    const high20 = Math.max(...candles.slice(-20).map((c) => c.high));
    const low20 = Math.min(...candles.slice(-20).map((c) => c.low));
    const closeLast = candles[candles.length - 1].close;
    const pivots = calculateRegionPivots(high20, low20, closeLast);
    const tailAtr = calculateATR(candles.slice(-100), 14);
    const latestAtr = tailAtr[tailAtr.length - 1]?.value || 55.0;

    return {
      ...base,
      isOriginal: false,
      latestAtr,
      pivots,
    };
  }, [symbol, tf, activeHistory, liveBars]);

  // Lazy Indicator Calculations (computed only when enabled, keeping multi-year 1m/5m charts instantaneous)
  const ema9 = useMemo(
    () => (effectiveIndConfig.showEma9 ? calculateEMA(baseData.candles, 9) : EMPTY_ARR),
    [baseData.candles, effectiveIndConfig.showEma9]
  );
  const ema21 = useMemo(
    () => (effectiveIndConfig.showEma21 ? calculateEMA(baseData.candles, 21) : EMPTY_ARR),
    [baseData.candles, effectiveIndConfig.showEma21]
  );
  const ema58 = useMemo(
    () => (effectiveIndConfig.showEma58 ? calculateEMA(baseData.candles, 58) : EMPTY_ARR),
    [baseData.candles, effectiveIndConfig.showEma58]
  );
  const sma50 = useMemo(
    () => (effectiveIndConfig.showSma50 ? calculateSMA(baseData.candles, 50) : EMPTY_ARR),
    [baseData.candles, effectiveIndConfig.showSma50]
  );
  const sma200 = useMemo(
    () => (effectiveIndConfig.showSma200 ? calculateSMA(baseData.candles, 200) : EMPTY_ARR),
    [baseData.candles, effectiveIndConfig.showSma200]
  );
  const vwapSeries = useMemo(
    () => (effectiveIndConfig.showVwap ? calculateVWAP(baseData.candles) : EMPTY_ARR),
    [baseData.candles, effectiveIndConfig.showVwap]
  );
  const bb = useMemo(
    () =>
      effectiveIndConfig.showBb25 || effectiveIndConfig.showBb30
        ? calculateBollingerBands(baseData.candles, 20)
        : EMPTY_BB,
    [baseData.candles, effectiveIndConfig.showBb25, effectiveIndConfig.showBb30]
  );
  const rsiSeries = useMemo(
    () => (effectiveIndConfig.showRsiPane ? calculateRSI(baseData.candles, 14) : EMPTY_ARR),
    [baseData.candles, effectiveIndConfig.showRsiPane]
  );
  const wprSeries = useMemo(
    () => (effectiveIndConfig.showWprPane ? calculateWilliamsR(baseData.candles, 14) : EMPTY_ARR),
    [baseData.candles, effectiveIndConfig.showWprPane]
  );
  const macdData = useMemo(
    () => (effectiveIndConfig.showMacdPane ? calculateMACD(baseData.candles) : undefined),
    [baseData.candles, effectiveIndConfig.showMacdPane]
  );
  const enrichedCandles = useMemo(() => {
    if (!effectiveIndConfig.showBrcBars && !effectiveIndConfig.showBrcLabels) {
      return baseData.candles;
    }
    const atr = calculateATR(baseData.candles, 14);
    const atrMap = {};
    for (let i = 0; i < atr.length; i++) atrMap[atr[i].time] = atr[i].value;
    return classifyBRCCandles(baseData.candles, atrMap);
  }, [baseData.candles, effectiveIndConfig.showBrcBars, effectiveIndConfig.showBrcLabels]);

  const data = useMemo(
    () => ({
      ...baseData,
      candles: enrichedCandles,
      ema9,
      ema21,
      ema58,
      sma50,
      sma200,
      vwapSeries,
      macdData,
      bb,
      rsiSeries,
      wprSeries,
    }),
    [baseData, enrichedCandles, ema9, ema21, ema58, sma50, sma200, vwapSeries, macdData, bb, rsiSeries, wprSeries]
  );

  // Reset Bar Replay when symbol or timeframe changes
  useEffect(() => {
    setReplayIndex(null);
    setReplayPlaying(false);
    setIsPickingReplay(false);
  }, [symbol, tf]);

  // Auto-advance Bar Replay timer
  useEffect(() => {
    if (!replayPlaying || replayIndex == null) return;
    const maxIdx = (data?.candles?.length || 1) - 1;
    if (replayIndex >= maxIdx) {
      setReplayPlaying(false);
      return;
    }
    const ms = replaySpeed === 5 ? 160 : replaySpeed === 2 ? 400 : 800;
    const id = setInterval(() => {
      setReplayIndex((idx) => {
        if (idx == null || idx >= maxIdx) {
          setReplayPlaying(false);
          return idx;
        }
        return idx + 1;
      });
    }, ms);
    return () => clearInterval(id);
  }, [replayPlaying, replayIndex, replaySpeed, data?.candles?.length]);

  // Apply Bar Replay slice cleanly across main chart & sub-panes
  const displayData = useMemo(() => {
    if (replayIndex == null || !data?.candles || data.candles.length === 0) return data;
    const end = Math.max(10, Math.min(data.candles.length, replayIndex + 1));
    const slicedCandles = data.candles.slice(0, end);
    const lastTime = slicedCandles[slicedCandles.length - 1]?.time;
    const filterArr = (arr) => (arr && lastTime != null ? sliceUpToTime(arr, lastTime) : EMPTY_ARR);

    const { zones, sweeps, stats } = detectLiquidity(slicedCandles);
    return {
      ...data,
      isReplay: true,
      candles: slicedCandles,
      lastPrice: slicedCandles[slicedCandles.length - 1]?.close || data.lastPrice,
      zones,
      sweeps,
      stats,
      ema9: filterArr(data.ema9),
      ema21: filterArr(data.ema21),
      ema58: filterArr(data.ema58),
      sma50: filterArr(data.sma50),
      sma200: filterArr(data.sma200),
      vwapSeries: filterArr(data.vwapSeries),
      rsiSeries: filterArr(data.rsiSeries),
      wprSeries: filterArr(data.wprSeries),
      macdData: data.macdData
        ? {
            macd: filterArr(data.macdData.macd),
            signal: filterArr(data.macdData.signal),
            histogram: filterArr(data.macdData.histogram),
          }
        : undefined,
      bb: data.bb
        ? {
            basis: filterArr(data.bb.basis),
            u25: filterArr(data.bb.u25),
            l25: filterArr(data.bb.l25),
            u30: filterArr(data.bb.u30),
            l30: filterArr(data.bb.l30),
          }
        : undefined,
    };
  }, [data, replayIndex]);

  const instrument = instrumentBySymbol[symbol];
  const isFav = favorites.includes(symbol);

  useEffect(() => {
    setSelected(null);
  }, [symbol, tf]);

  return (
    <div
      ref={dashboardRef}
      className={
        isDashboardFullscreen
          ? "fixed inset-0 z-[75] overflow-y-auto bg-[#06080C] text-slate-200"
          : "min-h-screen overflow-x-clip bg-[#06080C] text-slate-200"
      }
      data-testid="liquidity-page"
    >
      {!isDashboardFullscreen && <Header />}
      <main className={isDashboardFullscreen ? "pt-2 pb-6" : "pt-[72px]"}>
        <div
          className={
            isDashboardFullscreen
              ? "w-full max-w-none px-3 py-2 sm:px-5"
              : "mx-auto max-w-[1540px] px-4 py-8 sm:px-6 lg:px-8"
          }
        >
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
                {!isDashboardFullscreen && (
                  <>
                    <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                      Liquidity Zones & Quantitative Visualizer
                    </h1>
                    <p className="mt-1.5 max-w-2xl text-xs sm:text-sm leading-relaxed text-slate-400">
                      Buy-side and sell-side pools, sweep events, 5-year multi-asset datasets (NIFTY 50, Gold, Silver, BTC, ETH),
                      synced RSI & Williams %R oscillators, BRC volatility expansion & Interactive Drawing Tools.
                    </p>
                  </>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Dashboard Fullscreen Toggle Button */}
                <button
                  data-testid="dashboard-fullscreen-btn"
                  onClick={toggleDashboardFullscreen}
                  title={isDashboardFullscreen ? "Exit Dashboard Fullscreen (Esc)" : "Expand Full Dashboard Fullscreen"}
                  aria-pressed={isDashboardFullscreen}
                  className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 font-mono text-xs font-semibold transition-all shadow-lg ${
                    isDashboardFullscreen
                      ? "border-cyan-400/60 bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/30 shadow-cyan-500/15"
                      : "border-white/15 bg-[#0B0F17] text-slate-200 hover:border-amber-500/50 hover:text-amber-300"
                  }`}
                >
                  {isDashboardFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                  {isDashboardFullscreen ? "Exit Dashboard Fullscreen" : "Dashboard Fullscreen"}
                </button>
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
            <div className="panel-glass space-y-2.5 rounded-2xl p-3.5" data-testid="controls-bar">
              {/* Row 1: Quick Original Datasets + Selector + Timeframes + Chart Type + Bar Replay */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Instrument Selector */}
                <div className="flex items-center gap-1.5">
                  <button
                    data-testid="instrument-selector-open"
                    onClick={() => setSelectorOpen(true)}
                    className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B0F17] px-3 py-1.5 transition-colors hover:border-amber-500/40"
                    aria-haspopup="dialog"
                  >
                    <span className="font-ticker text-sm font-semibold text-white">{symbol}</span>
                    {instrument && (
                      <span className="hidden font-mono text-[9px] uppercase tracking-[0.14em] text-slate-500 sm:block">
                        {CATEGORY_LABELS[instrument.category]}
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
                    <Star className={`h-3.5 w-3.5 ${isFav ? "fill-amber-400 text-amber-400" : "text-slate-500"}`} />
                  </button>
                </div>

                {/* 1-Click Quick Switcher for Verified Original Historical Datasets */}
                <div className="flex flex-wrap items-center gap-1 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.04] p-1">
                  <span className="hidden xl:flex items-center gap-1 px-1.5 font-mono text-[9px] uppercase tracking-wider text-emerald-400/90">
                    <Database className="h-3 w-3" /> Original:
                  </span>
                  {ORIGINAL_QUICK_ASSETS.map((item) => {
                    const active = symbol === item.symbol;
                    return (
                      <button
                        key={item.symbol}
                        data-testid={`quick-asset-${item.symbol.toLowerCase().replace(/[^a-z0-9]/g, "-")}`}
                        onClick={() => setSymbol(item.symbol)}
                        className={`flex items-center gap-1.5 rounded-lg px-2 py-1 font-mono text-[10.5px] font-semibold transition-all ${
                          active
                            ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-inset ring-emerald-500/40"
                            : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
                        }`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-emerald-400" : "bg-emerald-500/40"}`} />
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                <div className="hidden h-5 w-[1px] bg-white/[0.08] sm:block" />

                {/* Timeframes */}
                <div className="flex flex-wrap gap-0.5" role="group" aria-label="Timeframe">
                  {TIMEFRAMES.map((t) => (
                    <button
                      key={t}
                      data-testid={`tf-${t}`}
                      onClick={() => setTf(t)}
                      aria-pressed={tf === t}
                      className={`rounded-lg px-2 py-1 font-tickermono text-xs transition-all duration-150 ${
                        tf === t
                          ? "bg-amber-500/[0.16] text-amber-300 ring-1 ring-inset ring-amber-500/40"
                          : "text-slate-500 hover:bg-white/[0.04] hover:text-slate-300"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                {/* TradingView Chart Type Switcher */}
                <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#0B0F17] px-2 py-1">
                  <CandlestickChart className="h-3.5 w-3.5 text-amber-400" />
                  <select
                    aria-label="Chart Type"
                    data-testid="chart-type-select"
                    value={chartType}
                    onChange={(e) => setChartType(e.target.value)}
                    className="bg-transparent font-mono text-[11px] text-slate-200 outline-none cursor-pointer"
                  >
                    {CHART_TYPES.map((ct) => (
                      <option key={ct.id} value={ct.id} className="bg-[#0B0F17] text-slate-200">
                        {ct.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Bar Replay Button / Controls */}
                {replayIndex == null ? (
                  <button
                    data-testid="bar-replay-start-btn"
                    onClick={() => {
                      setIsPickingReplay((p) => !p);
                      setActiveTool("cross");
                    }}
                    title="Bar Replay: Pick a historical candle to replay forward bar-by-bar"
                    className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-mono text-[11px] font-medium transition-colors ${
                      isPickingReplay
                        ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                        : "border-white/10 bg-[#0B0F17] text-slate-300 hover:border-cyan-500/40 hover:text-cyan-300"
                    }`}
                  >
                    <Rewind className="h-3.5 w-3.5" />
                    Replay
                  </button>
                ) : (
                  <div className="flex items-center gap-1 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 font-mono text-[11px]">
                    <button
                      onClick={() => setReplayPlaying((p) => !p)}
                      title={replayPlaying ? "Pause Replay" : "Play Replay"}
                      className="rounded p-1 text-cyan-300 hover:bg-cyan-500/20"
                    >
                      {replayPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      onClick={() =>
                        setReplayIndex((idx) =>
                          Math.min((data?.candles?.length || 1) - 1, (idx ?? 0) + 1)
                        )
                      }
                      title="Step Forward 1 Bar"
                      className="rounded p-1 text-cyan-300 hover:bg-cyan-500/20"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setReplaySpeed((s) => (s === 1 ? 2 : s === 2 ? 5 : 1))}
                      title="Replay Speed"
                      className="rounded px-1.5 py-0.5 text-[10px] font-bold text-amber-300 hover:bg-white/10"
                    >
                      {replaySpeed}x
                    </button>
                    <button
                      onClick={() => {
                        setReplayIndex(null);
                        setReplayPlaying(false);
                      }}
                      className="rounded px-1.5 py-0.5 text-[10px] text-rose-400 hover:bg-rose-500/20"
                    >
                      Exit
                    </button>
                  </div>
                )}

                {/* Indicators Library & AI Buttons */}
                <button
                  data-testid="indicator-library-btn"
                  onClick={() => setIndModalOpen(true)}
                  className="flex items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 font-mono text-[11px] font-medium text-cyan-300 transition-colors hover:bg-cyan-500/20 hover:border-cyan-500/50"
                >
                  <Sliders className="h-3.5 w-3.5" />
                  fx Indicators
                </button>

                <button
                  data-testid="ai-intelligence-btn"
                  onClick={() => setAnalyticsModalOpen(true)}
                  className="flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 font-mono text-[11px] font-semibold text-emerald-400 transition-all hover:bg-emerald-500/20 hover:border-emerald-500/60 shadow-[0_0_12px_rgba(16,185,129,0.12)]"
                >
                  <Zap className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
                  AI Intelligence
                </button>

                <button
                  data-testid="ict-checklist-btn"
                  onClick={() => setChecklistModalOpen(true)}
                  className="hidden sm:flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 font-mono text-[11px] font-semibold text-amber-300 transition-colors hover:bg-amber-500/20 hover:border-amber-500/50"
                >
                  <Compass className="h-3.5 w-3.5 text-amber-400" />
                  4-Behavior Checklist
                </button>
              </div>

              {/* Row 2: Quick Indicator Chips + Liquidity Toggles + Fullscreen */}
              <div className="flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-2">
                <button
                  data-testid="toggle-killzones-chip"
                  onClick={() => setIndConfig((c) => ({ ...c, showIctKillzones: !c.showIctKillzones }))}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-all ${
                    indConfig.showIctKillzones
                      ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-300"
                      : "border-white/10 text-slate-500 hover:text-slate-300"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${indConfig.showIctKillzones ? "bg-cyan-400" : "bg-slate-600"}`} />
                  ICT Killzones
                </button>
                {symbol !== "NIFTY 50" && (
                  <button
                    data-testid="toggle-volume-chip"
                    onClick={() => setIndConfig((c) => ({ ...c, showVolume: !c.showVolume }))}
                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-all ${
                      indConfig.showVolume
                        ? "border-slate-400/40 bg-slate-500/15 text-slate-200"
                        : "border-white/10 text-slate-500 hover:text-slate-300"
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${indConfig.showVolume ? "bg-slate-300" : "bg-slate-600"}`} />
                    Volume
                  </button>
                )}
                <button
                  onClick={() => setIndConfig((c) => ({ ...c, showVwap: !c.showVwap }))}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-all ${
                    indConfig.showVwap
                      ? "border-pink-500/40 bg-pink-500/10 text-pink-300"
                      : "border-white/10 text-slate-500 hover:text-slate-300"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${indConfig.showVwap ? "bg-pink-400" : "bg-slate-600"}`} />
                  VWAP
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
                  BRC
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
                  data-testid="toggle-rsi-chip"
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
                  data-testid="toggle-wpr-chip"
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
                <button
                  data-testid="toggle-macd-chip"
                  onClick={() => setIndConfig((c) => ({ ...c, showMacdPane: !c.showMacdPane }))}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-all ${
                    indConfig.showMacdPane
                      ? "border-teal-500/40 bg-teal-500/10 text-teal-300"
                      : "border-white/10 text-slate-500 hover:text-slate-300"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${indConfig.showMacdPane ? "bg-teal-400" : "bg-slate-600"}`} />
                  MACD
                </button>

                <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
                  <Toggle label="BSL" active={showBSL} onClick={() => setShowBSL((v) => !v)} testId="toggle-bsl" />
                  <Toggle label="SSL" active={showSSL} onClick={() => setShowSSL((v) => !v)} testId="toggle-ssl" />
                  <Toggle label="Sweeps" active={showSweeps} onClick={() => setShowSweeps((v) => !v)} testId="toggle-sweeps" />
                  <button
                    data-testid="chart-reset"
                    onClick={() => chartApi.current?.reset()}
                    className="flex items-center gap-1 rounded-full border border-white/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-slate-400 transition-colors hover:border-amber-500/30 hover:text-amber-300"
                  >
                    <RotateCcw className="h-3 w-3" /> Reset
                  </button>
                  <button
                    data-testid="chart-fullscreen"
                    onClick={() => setIsFullscreen((f) => !f)}
                    title={isFullscreen ? "Exit Chart Fullscreen" : "Chart Only Fullscreen"}
                    className="flex items-center gap-1 rounded-full border border-white/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-slate-300 transition-colors hover:border-amber-500/40 hover:text-amber-300"
                  >
                    {isFullscreen ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
                    {isFullscreen ? "Exit" : "Chart Full"}
                  </button>
                  <button
                    data-testid="toolbar-dashboard-fullscreen-btn"
                    onClick={toggleDashboardFullscreen}
                    title={isDashboardFullscreen ? "Exit Dashboard Fullscreen" : "Full Dashboard Fullscreen"}
                    className={`flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors ${
                      isDashboardFullscreen
                        ? "border-cyan-400/50 bg-cyan-500/15 text-cyan-200 hover:border-cyan-400"
                        : "border-white/10 text-slate-300 hover:border-cyan-500/40 hover:text-cyan-300"
                    }`}
                  >
                    {isDashboardFullscreen ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
                    {isDashboardFullscreen ? "Exit Dash" : "Dash Full"}
                  </button>
                </div>
              </div>
            </div>
          </Reveal>

          {/* Main Grid: Left Tools + Chart + Right Side Panels */}
          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
            {/* Chart Area with Docked Left Drawing Rail */}
            <div className="space-y-4">
              <Reveal delay={0.08}>
                <div
                  className={
                    isFullscreen
                      ? "fixed inset-0 z-[80] flex flex-col bg-[#06080C] p-3 sm:p-4"
                      : "panel-glass glow-amber relative rounded-2xl p-3 sm:p-4"
                  }
                  data-testid="chart-panel"
                >
                  {/* Chart Header Bar */}
                  <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-white/[0.07] pb-2">
                    <span className="font-ticker text-sm font-semibold text-white" data-testid="chart-symbol">
                      {symbol}
                    </span>
                    {instrument && (
                      <span className="text-xs text-slate-500">{instrument.name}</span>
                    )}
                    <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400">
                      {data.timeframe}
                      {data.requestedTf && data.timeframe !== data.requestedTf ? ` (from ${data.timeframe} base)` : ""} ·{" "}
                      {data.isOriginal
                        ? symbol === "NIFTY 50"
                          ? "Original 5-Year NSE Feed"
                          : "Original Multi-Year Historical Feed"
                        : feedState === "simulated"
                        ? "Simulated feed"
                        : "Live feed"}
                    </span>
                    {data.historyMeta && (
                      <span
                        data-testid="history-span-badge"
                        className="rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9.5px] text-emerald-300"
                      >
                        {data.historyMeta.bars.toLocaleString()} bars · {data.historyMeta.from} → {data.historyMeta.to}
                      </span>
                    )}
                    {historyLoading && (
                      <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[9.5px] text-amber-300 animate-pulse">
                        Loading {tf} history...
                      </span>
                    )}

                    <div className="ml-auto flex flex-wrap items-center gap-2 font-mono text-[9px] uppercase tracking-[0.12em] text-slate-500">
                      {isFullscreen && (
                        <div className="flex flex-wrap items-center gap-1 mr-1">
                          {ORIGINAL_QUICK_ASSETS.map((item) => (
                            <button
                              key={item.symbol}
                              onClick={() => setSymbol(item.symbol)}
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                                symbol === item.symbol
                                  ? "bg-emerald-500/20 text-emerald-300"
                                  : "text-slate-400 hover:bg-white/10 hover:text-white"
                              }`}
                            >
                              {item.label}
                            </button>
                          ))}
                          <span className="mx-1 text-slate-700">|</span>
                          {TIMEFRAMES.map((t) => (
                            <button
                              key={t}
                              onClick={() => setTf(t)}
                              className={`rounded px-1.5 py-0.5 text-[10px] transition-colors ${
                                tf === t
                                  ? "bg-amber-500/20 text-amber-300"
                                  : "text-slate-400 hover:text-white"
                              }`}
                            >
                              {t}
                            </button>
                          ))}
                          <span className="mx-1 text-slate-700">|</span>
                          <button
                            onClick={() => setIndConfig((c) => ({ ...c, showRsiPane: !c.showRsiPane }))}
                            className={`rounded px-1.5 py-0.5 text-[10px] ${
                              indConfig.showRsiPane ? "bg-indigo-500/20 text-indigo-300" : "text-slate-400 hover:text-white"
                            }`}
                          >
                            RSI
                          </button>
                          <button
                            onClick={() => setIndConfig((c) => ({ ...c, showWprPane: !c.showWprPane }))}
                            className={`rounded px-1.5 py-0.5 text-[10px] ${
                              indConfig.showWprPane ? "bg-sky-500/20 text-sky-300" : "text-slate-400 hover:text-white"
                            }`}
                          >
                            W%R
                          </button>
                        </div>
                      )}
                      <span className="flex items-center gap-1">
                        <span className="h-2 w-2 rounded-sm bg-amber-500/70" /> BSL
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="h-2 w-2 rounded-sm bg-sky-400/70" /> SSL
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="text-amber-500">▼</span> Sweep
                      </span>
                      {isFullscreen && (
                        <button
                          onClick={() => setIsFullscreen(false)}
                          className="ml-2 flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[10px] text-slate-200 hover:border-amber-500/40"
                        >
                          <Minimize2 className="h-3 w-3" /> Exit Fullscreen
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Main Chart + Drawing Rail + Synchronized Sub-Panes */}
                  <div className={`relative flex gap-2 ${isFullscreen ? "flex-1 min-h-0" : ""}`}>
                    {/* Drawing Rail */}
                    <div className="shrink-0 overflow-y-auto max-h-[620px]">
                      <DrawingRail
                        activeTool={activeTool}
                        onSelectTool={setActiveTool}
                        magnetActive={magnetActive}
                        onToggleMagnet={() => setMagnetActive((m) => !m)}
                        lockDrawings={lockDrawings}
                        onToggleLock={() => setLockDrawings((l) => !l)}
                        hideDrawings={hideDrawings}
                        onToggleHide={() => setHideDrawings((h) => !h)}
                        canUndo={undoStack.length > 0}
                        canRedo={redoStack.length > 0}
                        onUndo={handleUndoDrawing}
                        onRedo={handleRedoDrawing}
                        onClearDrawings={() => setDrawings([])}
                        onZoomIn={() => chartApi.current?.zoomIn()}
                        onZoomOut={() => chartApi.current?.zoomOut()}
                        onResetZoom={() => chartApi.current?.reset()}
                        onTakeSnapshot={() => chartApi.current?.takeSnapshot?.(symbol)}
                        drawingCount={drawings.length}
                      />
                    </div>

                    {/* Unified TradingView Stacked Multi-Pane Canvas Container */}
                    <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#070A10]">
                      {/* Primary Price Chart Pane */}
                      <div
                        className={`relative w-full ${
                          isFullscreen
                            ? "flex-1 min-h-[260px]"
                            : isDashboardFullscreen
                            ? "h-[500px] sm:h-[580px] lg:h-[630px]"
                            : "h-[430px] sm:h-[490px] lg:h-[530px]"
                        }`}
                      >
                        <LiquidityChart
                          data={displayData}
                          showBSL={showBSL}
                          showSSL={showSSL}
                          showSweeps={showSweeps}
                          selectedZone={selected}
                          onSelectZone={setSelected}
                          apiRef={chartApi}
                          indConfig={effectiveIndConfig}
                          chartType={chartType}
                          scaleMode={scaleMode}
                          autoScale={autoScale}
                          syncRef={syncRef}
                          showTimeScale={
                            !(indConfig.showRsiPane || indConfig.showWprPane || indConfig.showMacdPane)
                          }
                          hoverTime={hoverTime}
                          onCrosshairMoveGlobal={setHoverTime}
                          activeTool={activeTool}
                          onSelectTool={setActiveTool}
                          magnetActive={magnetActive}
                          lockDrawings={lockDrawings}
                          hideDrawings={hideDrawings}
                          drawings={drawings}
                          onUpdateDrawings={setDrawings}
                          onSelectRegionPivots={setRegionPivotsBox}
                          isPickingReplay={isPickingReplay}
                          onReplayPickBar={(idx) => {
                            setIsPickingReplay(false);
                            setReplayIndex(idx);
                            setReplayPlaying(false);
                          }}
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

                        {regionPivotsBox && (
                          <RegionPivotsCard
                            box={regionPivotsBox}
                            onClose={() => setRegionPivotsBox(null)}
                            symbol={symbol}
                          />
                        )}
                      </div>

                      {/* Synchronized Oscillator Sub-Panes (RSI, Williams %R, MACD) */}
                      {indConfig.showRsiPane && displayData.rsiSeries && (
                        <SubChartPane
                          type="rsi"
                          candles={displayData.candles}
                          data={displayData.rsiSeries}
                          title="RSI (14-Period Close)"
                          syncRef={syncRef}
                          showTimeScale={!indConfig.showWprPane && !indConfig.showMacdPane}
                          hoverTime={hoverTime}
                          onCrosshairMoveGlobal={setHoverTime}
                          onClose={() => setIndConfig((c) => ({ ...c, showRsiPane: false }))}
                        />
                      )}
                      {indConfig.showWprPane && displayData.wprSeries && (
                        <SubChartPane
                          type="wpr"
                          candles={displayData.candles}
                          data={displayData.wprSeries}
                          title="Williams %R (14-Period)"
                          syncRef={syncRef}
                          showTimeScale={!indConfig.showMacdPane}
                          hoverTime={hoverTime}
                          onCrosshairMoveGlobal={setHoverTime}
                          onClose={() => setIndConfig((c) => ({ ...c, showWprPane: false }))}
                        />
                      )}
                      {indConfig.showMacdPane && displayData.macdData && (
                        <SubChartPane
                          type="macd"
                          candles={displayData.candles}
                          macdData={displayData.macdData}
                          title="MACD (12, 26, 9)"
                          syncRef={syncRef}
                          showTimeScale={true}
                          hoverTime={hoverTime}
                          onCrosshairMoveGlobal={setHoverTime}
                          onClose={() => setIndConfig((c) => ({ ...c, showMacdPane: false }))}
                        />
                      )}

                      {/* TradingView Bottom Status, Date Range Presets & Scale Controls Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] bg-[#080B12] px-3 py-1.5 font-mono text-[10px] text-slate-400">
                        <div className="flex items-center gap-1">
                          {["1D", "5D", "1M", "3M", "1Y", "5Y", "ALL"].map((label) => {
                            const presetBars =
                              label === "ALL" ? null : TF_BARS_PRESETS[data.timeframe]?.[label] ?? null;
                            return (
                              <button
                                key={label}
                                data-testid={`range-preset-${label.toLowerCase()}`}
                                onClick={() => chartApi.current?.setVisibleBars?.(presetBars)}
                                className="rounded px-1.5 py-0.5 text-slate-400 hover:bg-white/10 hover:text-amber-300 transition-colors"
                              >
                                {label}
                              </button>
                            );
                          })}
                          <button
                            onClick={() => chartApi.current?.scrollToLatest?.()}
                            title="Jump to Latest Bar"
                            className="ml-1 flex items-center gap-0.5 rounded border border-white/10 px-1.5 py-0.5 text-slate-300 hover:border-amber-500/40 hover:text-amber-300"
                          >
                            <ChevronsRight className="h-3 w-3" /> Latest
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="hidden sm:inline text-slate-500">{utcNow} UTC</span>
                          <div className="h-3 w-[1px] bg-white/10 hidden sm:block" />
                          <button
                            data-testid="scale-pct-btn"
                            onClick={() => setScaleMode((m) => (m === "pct" ? "normal" : "pct"))}
                            title="Percentage Price Scale"
                            className={`rounded px-1.5 py-0.5 transition-colors ${
                              scaleMode === "pct"
                                ? "bg-amber-500/20 text-amber-300"
                                : "text-slate-400 hover:text-white"
                            }`}
                          >
                            %
                          </button>
                          <button
                            data-testid="scale-log-btn"
                            onClick={() => setScaleMode((m) => (m === "log" ? "normal" : "log"))}
                            title="Logarithmic Price Scale"
                            className={`rounded px-1.5 py-0.5 transition-colors ${
                              scaleMode === "log"
                                ? "bg-amber-500/20 text-amber-300"
                                : "text-slate-400 hover:text-white"
                            }`}
                          >
                            log
                          </button>
                          <button
                            data-testid="scale-auto-btn"
                            onClick={() => setAutoScale((a) => !a)}
                            title="Auto Fit Price Scale"
                            className={`rounded px-1.5 py-0.5 transition-colors ${
                              autoScale
                                ? "bg-amber-500/20 text-amber-300"
                                : "text-slate-400 hover:text-white"
                            }`}
                          >
                            auto
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </Reveal>

              {/* Bottom Tapes & Statistics */}
              <div className="grid gap-4 sm:grid-cols-2">
                <Reveal delay={0.12}>
                  <TapePanel sweeps={displayData.sweeps} symbol={symbol} />
                </Reveal>
                <Reveal delay={0.16}>
                  <StatsPanel stats={displayData.stats} symbol={symbol} />
                </Reveal>
              </div>
            </div>

            {/* Right Side Panels */}
            <div className="space-y-4">
              {/* AI Stop-Hunt Intelligence Panel */}
              <Reveal delay={0.06}>
                <IctAiIntelligencePanel
                  symbol={symbol}
                  currentPrice={displayData.lastPrice}
                  atr={displayData.latestAtr || displayData.candles?.[displayData.candles.length - 1]?.atr || 55.0}
                  checklistData={ictData?.checklists || {}}
                  predictionData={ictData?.predictions || {}}
                  onOpenChecklist={() => setChecklistModalOpen(true)}
                  onOpenAnalytics={() => setAnalyticsModalOpen(true)}
                />
              </Reveal>

              <Reveal delay={0.1}>
                <PoolsPanel zones={displayData.zones} symbol={symbol} selected={selected} onSelect={setSelected} />
              </Reveal>
              <Reveal delay={0.14}>
                <DetailsPanel zone={selected} symbol={symbol} />
              </Reveal>
            </div>
          </div>

          {/* Footer Disclaimer */}
          <p className="mt-8 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4 text-[11px] leading-relaxed text-slate-600">
            {data.isOriginal
              ? `${symbol} candlestick bars, indicators (EMAs, SMAs, VWAP, Bollinger Bands, RSI, Williams %R, MACD, Daily Pivots, BRC classifications) are derived directly from the original multi-timeframe historical market dataset.`
              : feedState === "simulated"
                ? "All candles, zones, sweeps and statistics on this page are generated by the LiquidityLens simulated market engine for design preview. Nothing here is live market data, and no displayed zone or signal guarantees any market move."
                : "Candles are sourced from the live provider feed for this instrument; liquidity zones, sweep events and statistics are derived from that data. No displayed zone or signal guarantees any market move."}
          </p>
        </div>
      </main>
      {!isDashboardFullscreen && <Footer />}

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
        symbol={symbol}
        config={effectiveIndConfig}
        onChangeConfig={setIndConfig}
        onClearAll={handleClearAllIndicators}
        onResetDefaults={() =>
          setIndConfig({
            showEma9: false,
            showEma21: false,
            showEma58: false,
            showSma50: false,
            showSma200: false,
            showVwap: false,
            showVolume: symbol !== "NIFTY 50",
            showBb25: false,
            showBb30: false,
            showBrcBars: false,
            showBrcLabels: false,
            showClassicPivots: false,
            showFibPivots: false,
            showRsiPane: false,
            showWprPane: false,
            showMacdPane: false,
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
