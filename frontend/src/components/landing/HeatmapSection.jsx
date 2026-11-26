import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X, ArrowUpRight } from "lucide-react";
import { Reveal, SectionHeading } from "./Reveal";
import {
  INSTRUMENTS,
  instrumentBySymbol,
  perfChange,
  formatRegPrice,
  CATEGORY_LABELS,
} from "@/data/registry";
import { squarify, colorFor } from "@/lib/treemap";
import { useInstrument } from "@/lib/instrumentContext";
import { useQuotes, signedPct } from "@/lib/quotesContext";
import { FeedBadge } from "./FeedBadge";

const CATEGORIES = [
  { id: "commodity", label: "Commodities" },
  { id: "forex", label: "Forex" },
  { id: "us", label: "US Stocks" },
  { id: "india", label: "Indian Stocks" },
  { id: "crypto", label: "Crypto" },
];

const PERIODS = ["1D", "1W", "1M", "3M", "YTD"];

const WEIGHT_LABEL = {
  commodity: "Volume / OI",
  forex: "Rel. volume",
  us: "Market cap",
  india: "Free-float cap",
  crypto: "Market cap",
  index: "Index weight",
};

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const fmtSigned = (v) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;

const HeatmapPopup = ({ symbol, period, timestamp, onClose, onOpenTerminal }) => {
  const reduced = useReducedMotion();
  const closeRef = useRef(null);
  const { quotes, categories } = useQuotes();

  useEffect(() => {
    if (!symbol) return;
    closeRef.current?.focus();
    window.__lenis?.stop();
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.__lenis?.start();
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [symbol, onClose]);

  const inst = symbol ? instrumentBySymbol[symbol] : null;
  const q = symbol ? quotes[symbol] : null;
  const live = !!(q && q.price != null);
  const feed = live ? q.state || "live" : "simulated";
  const perf = symbol
    ? live && period === "1D" && q.changePct != null
      ? { value: q.changePct, pct: signedPct(q.changePct), positive: q.changePct >= 0, scale: 3.5 }
      : perfChange(symbol, period)
    : null;

  return createPortal(
    <AnimatePresence>
      {symbol && inst && (
        <motion.div
          key="heatmap-popup"
          className="fixed inset-0 z-[90] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onClose}
            data-testid="heatmap-popup-backdrop"
            aria-hidden="true"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`${inst.name} heatmap details — simulated data`}
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 18 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="panel-glass glow-amber relative w-full max-w-md rounded-3xl p-6 sm:p-8"
            data-testid="heatmap-popup"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="truncate font-display text-2xl font-bold tracking-tight text-white">
                  {inst.name}
                </h3>
                <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.2em] text-slate-500">
                  {inst.symbol} · {CATEGORY_LABELS[inst.category]}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <FeedBadge state={feed} testId="heatmap-popup-badge" />
                <button
                  ref={closeRef}
                  data-testid="heatmap-popup-close"
                  onClick={onClose}
                  aria-label="Close instrument details"
                  className="rounded-full border border-white/10 p-2 text-slate-400 transition-colors hover:border-amber-500/40 hover:text-amber-400"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-5 flex items-end justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500">
                  Reference price
                </p>
                <p className="mt-1 font-tickermono text-3xl font-semibold text-white">
                  {live ? formatRegPrice(inst.symbol, q.price) : formatRegPrice(inst.symbol)}
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1.5 font-tickermono text-sm font-semibold ${
                  perf.positive
                    ? "bg-emerald-500/10 text-emerald-400"
                    : "bg-rose-500/10 text-rose-400"
                }`}
              >
                {perf.pct} <span className="text-[10px] opacity-60">/ {period}</span>
              </span>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              {[
                ["Weight", `${inst.weight} · ${WEIGHT_LABEL[inst.category]}`],
                ["Exchange", inst.exchange],
                ["Provider", inst.provider],
                ["Status", inst.realtime ? "Real-time capable" : "Delayed feed"],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                  <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-slate-600">
                    {label}
                  </p>
                  <p className="mt-1 truncate font-tickermono text-xs text-slate-200">{value}</p>
                </div>
              ))}
            </div>

            <button
              data-testid="heatmap-popup-open-terminal"
              onClick={() => onOpenTerminal(inst.symbol)}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-amber-500 px-6 py-3 text-sm font-semibold text-[#06080C] shadow-[0_0_30px_rgba(245,158,11,0.3)] transition-all hover:bg-amber-400"
            >
              Open in Liquidity Zones <ArrowUpRight className="h-4 w-4" />
            </button>
            <p className="mt-4 text-center font-mono text-[9px] uppercase tracking-[0.16em] text-slate-600">
              Sample data · Updated {timestamp}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

const Stat = ({ label, testId, children, tone = "text-white" }) => (
  <div data-testid={testId}>
    <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-slate-600">{label}</p>
    <p className={`mt-1 font-tickermono text-sm font-semibold ${tone}`}>{children}</p>
  </div>
);

export const HeatmapSection = () => {
  const [cat, setCat] = useState("us");
  const [period, setPeriod] = useState("1D");
  const [tip, setTip] = useState(null);
  const [popup, setPopup] = useState(null);
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(0);
  const reduced = useReducedMotion();
  const { setSymbol } = useInstrument();
  const navigate = useNavigate();
  const { quotes, categories } = useQuotes();
  const [timestamp] = useState(() => `${new Date().toISOString().slice(11, 16)} UTC`);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const withPerf = useMemo(
    () =>
      INSTRUMENTS.filter((i) => i.category === cat).map((i) => {
        const q = quotes[i.symbol];
        const live = !!(q && q.price != null);
        return {
          ...i,
          live,
          livePrice: live ? q.price : null,
          perf:
            live && period === "1D" && q.changePct != null
              ? { value: q.changePct, pct: signedPct(q.changePct), positive: q.changePct >= 0, scale: 3.5 }
              : perfChange(i.symbol, period),
        };
      }),
    [cat, period, quotes]
  );

  const liveCount = withPerf.filter((i) => i.live).length;
  const feedState =
    liveCount === 0 ? "simulated" : liveCount === withPerf.length ? "live" : "live";

  const stats = useMemo(() => {
    const totalW = withPerf.reduce((s, i) => s + i.weight, 0) || 1;
    const avg = withPerf.reduce((s, i) => s + i.perf.value * i.weight, 0) / totalW;
    const sorted = [...withPerf].sort((a, b) => b.perf.value - a.perf.value);
    return {
      count: withPerf.length,
      advancing: withPerf.filter((i) => i.perf.value > 0).length,
      declining: withPerf.filter((i) => i.perf.value < 0).length,
      avg,
      strongest: sorted[0],
      weakest: sorted[sorted.length - 1],
    };
  }, [withPerf]);

  const treemapWidth = Math.max(width, 860);
  const treemapHeight = treemapWidth > 1100 ? 600 : treemapWidth > 700 ? 520 : 460;

  const rects = useMemo(() => {
    if (!width) return [];
    const sorted = [...withPerf].sort((a, b) => b.weight - a.weight);
    return squarify(sorted, 0, 0, treemapWidth, treemapHeight);
  }, [withPerf, treemapWidth, treemapHeight, width]);

  const boxTransition = reduced
    ? "none"
    : "left .5s cubic-bezier(.22,1,.36,1), top .5s cubic-bezier(.22,1,.36,1), width .5s cubic-bezier(.22,1,.36,1), height .5s cubic-bezier(.22,1,.36,1), background-color .4s ease";

  return (
    <section id="heatmap" className="relative py-20 sm:py-28" data-testid="heatmap-section">
      <div
        className="absolute left-1/2 top-24 h-96 w-[60rem] max-w-full -translate-x-1/2 rounded-full bg-amber-500/[0.04] blur-[140px]"
        aria-hidden="true"
      />
      <div className="relative mx-auto max-w-[1500px] px-4 sm:px-6 lg:px-8">
        <SectionHeading
          overline="Cross-market visualization"
          title="Market heatmap"
          sub="A proportional treemap of the instrument universe — box size encodes market weight, color encodes performance over the selected period."
        />

        <Reveal className="mt-10">
          <div className="panel-glass rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  data-testid={`heatmap-tab-${c.id}`}
                  onClick={() => setCat(c.id)}
                  aria-pressed={cat === c.id}
                  className={`rounded-full border px-4 py-2 text-sm font-medium transition-all duration-300 ${
                    cat === c.id
                      ? "border-amber-500/40 bg-amber-500/[0.12] text-amber-300"
                      : "border-white/[0.08] bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-slate-200"
                  }`}
                >
                  {c.label}
                </button>
              ))}
              <div className="flex gap-1.5 sm:ml-auto" role="group" aria-label="Time period">
                {PERIODS.map((p) => (
                  <button
                    key={p}
                    data-testid={`heatmap-period-${p}`}
                    onClick={() => setPeriod(p)}
                    aria-pressed={period === p}
                    className={`rounded-lg px-3 py-2 font-tickermono text-xs transition-all duration-200 ${
                      period === p
                        ? "bg-amber-500/[0.14] text-amber-300 ring-1 ring-inset ring-amber-500/40"
                        : "text-slate-500 hover:bg-white/[0.04] hover:text-slate-300"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div
              className="mt-4 flex flex-wrap gap-x-10 gap-y-4 border-t border-white/[0.07] pt-4"
              data-testid="heatmap-stats"
            >
              <Stat label="Instruments" testId="heat-stat-count">{stats.count}</Stat>
              <Stat label="Advancing" testId="heat-stat-advancing" tone="text-emerald-400">
                {stats.advancing}
              </Stat>
              <Stat label="Declining" testId="heat-stat-declining" tone="text-rose-400">
                {stats.declining}
              </Stat>
              <Stat
                label={`${CATEGORIES.find((c) => c.id === cat)?.label} · ${period}`}
                testId="heat-stat-avg"
                tone={stats.avg >= 0 ? "text-emerald-400" : "text-rose-400"}
              >
                {fmtSigned(stats.avg)}
              </Stat>
              <Stat label="Strongest" testId="heat-stat-strongest" tone="text-emerald-400">
                {stats.strongest ? `${stats.strongest.symbol} ${stats.strongest.perf.pct}` : "—"}
              </Stat>
              <Stat label="Weakest" testId="heat-stat-weakest" tone="text-rose-400">
                {stats.weakest ? `${stats.weakest.symbol} ${stats.weakest.perf.pct}` : "—"}
              </Stat>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.08} className="mt-5">
          <div className="panel-glass glow-amber rounded-2xl p-2 sm:p-3">
            <div ref={wrapRef} className="slim-scroll overflow-x-auto">
              <div
                className="relative"
                style={{ width: treemapWidth, height: treemapHeight }}
                data-testid="heatmap-treemap"
              >
                {rects.map((r) => {
                  const area = r.w * r.h;
                  return (
                    <button
                      key={`${cat}-${r.symbol}`}
                      data-testid={`heat-box-${slug(r.symbol)}`}
                      onMouseEnter={(e) => setTip({ symbol: r.symbol, x: e.clientX, y: e.clientY })}
                      onMouseMove={(e) =>
                        setTip((t) =>
                          t && t.symbol === r.symbol ? { ...t, x: e.clientX, y: e.clientY } : t
                        )
                      }
                      onMouseLeave={() => setTip(null)}
                      onFocus={(e) => {
                        const b = e.currentTarget.getBoundingClientRect();
                        setTip({ symbol: r.symbol, x: b.left + b.width / 2, y: b.top });
                      }}
                      onBlur={() => setTip(null)}
                      onClick={() => setPopup(r.symbol)}
                      aria-label={`${r.name} — ${r.perf.pct} over ${period}, open details`}
                      className="absolute overflow-hidden rounded-[4px] border border-black/50 text-left hover:z-10 hover:brightness-125 focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500/60"
                      style={{
                        left: r.x + 1,
                        top: r.y + 1,
                        width: Math.max(r.w - 2, 0),
                        height: Math.max(r.h - 2, 0),
                        backgroundColor: colorFor(r.perf.value, r.perf.scale),
                        transition: boxTransition,
                      }}
                    >
                      <span className="block p-1.5">
                        <span
                          className={`block font-tickermono font-semibold leading-tight text-white ${
                            area > 14000 ? "text-sm" : area > 5000 ? "text-[11px]" : "text-[9px]"
                          }`}
                        >
                          {r.symbol}
                        </span>
                        {area > 2200 && (
                          <span
                            className={`block font-tickermono leading-tight text-white/75 ${
                              area > 14000 ? "text-[11px]" : "text-[9px]"
                            }`}
                          >
                            {r.perf.pct}
                          </span>
                        )}
                        {area > 14000 && (
                          <span className="block font-tickermono text-[10px] leading-tight text-white/55">
                            {formatRegPrice(r.symbol, r.livePrice)}
                          </span>
                        )}
                        {area > 26000 && (
                          <span className="block truncate text-[10px] leading-tight text-white/45">
                            {r.name}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-2 py-3 font-mono text-[10px] uppercase tracking-[0.16em] text-slate-600">
              <span>Size = {WEIGHT_LABEL[cat]}</span>
              <span aria-hidden="true">·</span>
              <span>Color = {period} performance</span>
              <span className="ml-auto">
                {period === "1D" && liveCount > 0
                  ? `Source: Live provider feed (${liveCount}/${withPerf.length}) · Updated ${timestamp}`
                  : `Source: LiquidityLens simulated registry · Updated ${timestamp}`}
              </span>
              <FeedBadge state={period === "1D" ? feedState : "simulated"} testId="heatmap-badge" />
            </div>
          </div>
        </Reveal>
      </div>

      {tip &&
        createPortal(
          <div
            data-testid="heatmap-tooltip"
            className="panel-metal pointer-events-none fixed z-[95] w-60 rounded-xl p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.65)]"
            style={{
              left: Math.min(tip.x + 14, window.innerWidth - 260),
              top: Math.min(tip.y + 14, window.innerHeight - 170),
            }}
          >
            {(() => {
              const inst = instrumentBySymbol[tip.symbol];
              if (!inst) return null;
              const p = perfChange(tip.symbol, period);
              return (
                <>
                  <p className="truncate font-ticker text-sm font-semibold text-white">
                    {inst.name}
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                    {inst.symbol} · {CATEGORY_LABELS[inst.category]}
                  </p>
                  <div className="mt-2 flex items-end justify-between">
                    <span className="font-tickermono text-base font-semibold text-white">
                      {formatRegPrice(inst.symbol)}
                    </span>
                    <span
                      className={`font-tickermono text-sm font-semibold ${
                        p.positive ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {p.pct}
                      <span className="text-[10px] text-white/40"> / {period}</span>
                    </span>
                  </div>
                  <p className="mt-2 border-t border-white/[0.07] pt-2 font-mono text-[10px] text-slate-500">
                    {WEIGHT_LABEL[inst.category]}: {inst.weight} · Simulated · {timestamp}
                  </p>
                </>
              );
            })()}
          </div>,
          document.body
        )}

      <HeatmapPopup
        symbol={popup}
        period={period}
        timestamp={timestamp}
        onClose={() => setPopup(null)}
        onOpenTerminal={(s) => {
          setPopup(null);
          setSymbol(s);
          navigate("/liquidity-zones");
          window.scrollTo(0, 0);
        }}
      />
    </section>
  );
};
