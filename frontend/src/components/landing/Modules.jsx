import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Inbox, CloudOff, Radio, ArrowRight } from "lucide-react";
import { Reveal, SectionHeading } from "./Reveal";
import { HoverDetailCard } from "./HoverDetailCard";
import { FeedBadge } from "./FeedBadge";
import { modules, instrumentDetails } from "@/data/simulated";
import { INSTRUMENTS, sampleChange, formatRegPrice, perfChange, registryDetail } from "@/data/registry";
import { generateMarket, detectLiquidity, formatPrice, formatTime } from "@/lib/marketEngine";
import { colorFor } from "@/lib/treemap";
import { scrollToId } from "@/lib/scroll";
import { useQuotes, signedPct, applyLiveQuote } from "@/lib/quotesContext";

const API = process.env.REACT_APP_BACKEND_URL;
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");

// LoadingState/EmptyState/UnavailableState below are retained for the
// Phase 2 dashboard, where live feeds genuinely load, empty or fail.

const impactStyle = (impact) =>
  impact === "High"
    ? "border-rose-500/30 bg-rose-500/10 text-rose-400"
    : impact === "Medium"
      ? "border-amber-500/30 bg-amber-500/10 text-amber-400"
      : "border-white/10 bg-white/[0.04] text-slate-400";

const LoadingState = () => (
  <div className="animate-pulse space-y-4" data-testid="module-state-loading">
    <div className="h-5 w-1/3 rounded bg-white/[0.06]" />
    {[...Array(4)].map((_, i) => (
      <div key={i} className="flex items-center gap-4">
        <div className="h-9 w-9 rounded-lg bg-white/[0.06]" />
        <div className="flex-1 space-y-2">
          <div className="h-3 w-2/5 rounded bg-white/[0.06]" />
          <div className="h-2.5 w-1/4 rounded bg-white/[0.04]" />
        </div>
        <div className="h-3 w-14 rounded bg-white/[0.06]" />
      </div>
    ))}
  </div>
);

const EmptyState = () => (
  <div className="flex flex-col items-center justify-center py-14 text-center" data-testid="module-state-empty">
    <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] text-slate-500">
      <Inbox className="h-6 w-6" />
    </span>
    <p className="mt-5 font-display text-base font-semibold text-slate-300">Nothing here yet</p>
    <p className="mt-1.5 max-w-xs text-sm text-slate-500">
      Watchlists and feeds populate when live data connections ship in Phase 2.
    </p>
  </div>
);

const UnavailableState = () => (
  <div className="flex flex-col items-center justify-center py-14 text-center" data-testid="module-state-unavailable">
    <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-500/20 bg-rose-500/[0.06] text-rose-400">
      <CloudOff className="h-6 w-6" />
    </span>
    <p className="mt-5 font-display text-base font-semibold text-slate-300">Data feed unavailable</p>
    <p className="mt-1.5 max-w-xs text-sm text-slate-500">
      Automatic reconnection and provider failover ship with the live API integrations.
    </p>
    <span className="mt-4 rounded-full border border-white/10 px-4 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
      Retry — placeholder
    </span>
  </div>
);

const OVERVIEW_TABS = [
  { id: "crypto", label: "Crypto" },
  { id: "india", label: "Indian Stocks" },
  { id: "us", label: "US Stocks" },
  { id: "forex", label: "Forex" },
  { id: "commodity", label: "Commodities" },
  { id: "index", label: "Indices" },
];

const OverviewPreview = () => {
  const [tab, setTab] = useState("crypto");
  const { quotes } = useQuotes();
  const rows = useMemo(
    () =>
      INSTRUMENTS.filter((i) => i.category === tab).map((i) => {
        const q = quotes[i.symbol];
        const live = !!(q && q.price != null);
        return {
          ...i,
          live,
          livePrice: live ? q.price : null,
          chg:
            live && q.changePct != null
              ? { pct: signedPct(q.changePct), positive: q.changePct >= 0 }
              : sampleChange(i.symbol),
        };
      }),
    [tab, quotes]
  );
  const activeTab = OVERVIEW_TABS.find((t) => t.id === tab);

  return (
    <div data-testid="module-preview-overview">
      <div className="flex gap-1.5 overflow-x-auto pb-3" role="tablist" aria-label="Market type">
        {OVERVIEW_TABS.map((t) => (
          <button
            key={t.id}
            data-testid={`overview-tab-${t.id}`}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`whitespace-nowrap rounded-full border px-4 py-2 text-xs font-medium transition-all duration-300 ${
              tab === t.id
                ? "border-amber-500/40 bg-amber-500/[0.12] text-amber-300"
                : "border-white/[0.08] bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-slate-200"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.2em] text-slate-500" data-testid="overview-count">
        {rows.length} instruments · {activeTab.label}
      </p>
      <div className="slim-scroll max-h-[420px] overflow-y-auto pr-2">
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
          >
            <div className="divide-y divide-white/[0.05]">
              {rows.map((rec) => (
                <HoverDetailCard
                  key={rec.symbol}
                  detail={applyLiveQuote(
                    instrumentDetails[rec.symbol] ?? registryDetail(rec.symbol),
                    quotes[rec.symbol],
                    (p) => formatPrice(rec.symbol, p)
                  )}
                  testId={`overview-detail-${slug(rec.symbol)}`}
                  triggerTestId={`overview-row-${slug(rec.symbol)}`}
                  className="block cursor-pointer rounded-lg px-2 transition-colors duration-200 hover:bg-white/[0.04] focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500/50"
                >
                  <div className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[13px] font-semibold text-white">{rec.symbol}</p>
                      <p className="truncate text-[11px] text-slate-500">{rec.name}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-right">
                      <span className="font-tickermono text-xs text-slate-300">
                        {rec.live ? formatRegPrice(rec.symbol, rec.livePrice) : formatRegPrice(rec.symbol)}
                      </span>
                      <span
                        className={`inline-block w-[64px] text-right font-tickermono text-[11px] ${
                          rec.chg.positive ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {rec.chg.pct}
                      </span>
                    </div>
                  </div>
                </HoverDetailCard>
              ))}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};

const LiquidityPreview = () => {
  const navigate = useNavigate();
  const [liveBars, setLiveBars] = useState(null);
  useEffect(() => {
    let dead = false;
    fetch(`${API}/api/market/candles?symbol=${encodeURIComponent("BTC/USD")}&timeframe=15m`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (!dead && d.candles && d.candles.length > 2 && d.live !== false) {
          setLiveBars(d.candles);
        }
      })
      .catch(() => {});
    return () => { dead = true; };
  }, []);
  const eng = useMemo(() => {
    if (liveBars) {
      const { zones, sweeps } = detectLiquidity(liveBars);
      return { zones, sweeps };
    }
    return generateMarket("BTC/USD", "15m");
  }, [liveBars]);
  const zones = [...eng.zones].sort((a, b) => b.strength - a.strength).slice(0, 4);
  const alerts = eng.sweeps.slice(-3).reverse();
  return (
    <div data-testid="module-preview-liquidity">
      <div className="grid gap-8 md:grid-cols-2">
      <div className="space-y-3.5">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-500">BTC/USD pool depth</p>
        {zones.map((z) => (
          <div key={z.id}>
            <div className="mb-1.5 flex items-center justify-between font-mono text-[11px]">
              <span className="text-slate-300">{formatPrice("BTC/USD", z.price)}</span>
              <span className={z.side === "BSL" ? "text-amber-400/80" : "text-sky-400/80"}>
                {z.side === "BSL" ? "Buy-side" : "Sell-side"} · {z.status}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-white/[0.04]">
              <div
                className={`h-full rounded-full ${
                  z.side === "BSL"
                    ? "bg-gradient-to-r from-amber-500/30 to-amber-400/70"
                    : "bg-gradient-to-r from-sky-500/30 to-sky-400/70"
                }`}
                style={{ width: `${z.strength}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-500">Sweep tape</p>
        <div className="mt-3.5 space-y-3">
          {alerts.length === 0 ? (
            <p className="text-xs text-slate-500">No sweeps on the current series.</p>
          ) : (
            alerts.map((s) => (
              <div key={s.zoneId} className="flex gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                <Radio className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500/70" />
                <div>
                  <p className="font-mono text-[10px] text-slate-500">{formatTime(s.time)}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    {s.side === "BSL" ? "Buy-side" : "Sell-side"} liquidity swept at{" "}
                    {formatPrice("BTC/USD", s.price)} — price rejected back through the level
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
      </div>
      <button
        data-testid="liquidity-open-terminal"
        onClick={() => {
          navigate("/liquidity-zones");
          window.scrollTo(0, 0);
        }}
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-amber-500 px-6 py-3 text-sm font-semibold text-[#06080C] shadow-[0_0_30px_rgba(245,158,11,0.25)] transition-all duration-300 hover:bg-amber-400 hover:shadow-[0_0_44px_rgba(245,158,11,0.4)]"
      >
        Open Liquidity Zones terminal <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
};

const NewsPreview = ({ data }) => {
  const [news, setNews] = useState(null);
  useEffect(() => {
    let dead = false;
    fetch(`${API}/api/market/news?asset_class=all`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => !dead && setNews(d))
      .catch(() => !dead && setNews({ items: null, live: false }));
    return () => { dead = true; };
  }, []);

  const live = !!(news && news.live && news.items && news.items.length);
  const rows = live
    ? news.items.slice(0, 4).map((it) => ({
        key: it.id || it.title,
        source: it.source || "News",
        time: (it.publishedAt || "").slice(11, 16) || "—",
        title: it.title,
        impact: it.impact,
        sentiment: it.sentiment != null ? (it.sentiment >= 0 ? `+${it.sentiment}` : `${it.sentiment}`) : "Neutral",
      }))
    : data.items.map((it) => ({ ...it, key: it.title }));

  return (
    <div data-testid="module-preview-news">
      <div className="mb-4 flex items-center justify-between">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-500">
          {live ? "Live news & sentiment" : "Simulated news — live feed offline"}
        </p>
        <FeedBadge state={news === null ? "loading" : live ? "live" : "simulated"} testId="news-badge" />
      </div>
      <div className="space-y-3">
        {rows.map((item) => (
          <div key={item.key} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 transition-colors hover:border-amber-500/20">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em]">
              <span className="text-slate-400">{item.source}</span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-500">{item.time}</span>
              <span className={`ml-auto rounded-full border px-2 py-0.5 ${impactStyle(item.impact)}`}>
                {item.impact} impact
              </span>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-200">{item.title}</p>
            <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-amber-200/60">
              Sentiment: {item.sentiment}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

const HeatmapPreview = () => {
  const top = useMemo(
    () =>
      INSTRUMENTS.filter((i) => i.category === "us")
        .sort((a, b) => b.weight - a.weight)
        .slice(0, 8)
        .map((i) => ({ ...i, perf: perfChange(i.symbol, "1D") })),
    []
  );
  return (
    <div data-testid="module-preview-heatmap">
      <div className="flex h-28 gap-1 overflow-hidden rounded-xl">
        {top.map((i) => (
          <div
            key={i.symbol}
            className="flex flex-col items-center justify-center rounded-lg border border-black/40 transition-all duration-300 hover:brightness-125"
            style={{
              flexGrow: i.weight,
              flexBasis: 0,
              backgroundColor: colorFor(i.perf.value, i.perf.scale),
            }}
            title={`${i.name} ${i.perf.pct}`}
          >
            <span className="font-tickermono text-[10px] font-semibold text-white">{i.symbol}</span>
            <span className="font-tickermono text-[9px] text-white/70">{i.perf.pct}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-slate-500">
        A teaser of the full proportional treemap — five asset categories, five time
        periods, weight-sized blocks.
      </p>
      <button
        data-testid="heatmap-open-full"
        onClick={() => scrollToId("heatmap")}
        className="mt-4 inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/[0.08] px-5 py-2.5 text-sm font-semibold text-amber-300 transition-all duration-300 hover:border-amber-500/50 hover:bg-amber-500/[0.14]"
      >
        Open full heatmap →
      </button>
    </div>
  );
};

const CalendarPreview = ({ data }) => {
  const [cal, setCal] = useState(null);
  useEffect(() => {
    let dead = false;
    fetch(`${API}/api/market/calendar`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => !dead && setCal(d))
      .catch(() => !dead && setCal({ events: null, live: false }));
    return () => { dead = true; };
  }, []);

  const live = !!(cal && cal.live && cal.events && cal.events.length);
  const rows = live
    ? cal.events.slice(0, 6).map((e) => {
        let time = "—";
        try {
          const d = new Date(e.time);
          if (!isNaN(d)) time = d.toISOString().slice(11, 16);
        } catch { /* keep — */ }
        return {
          key: `${e.event}-${e.time}`,
          time,
          currency: e.country || "—",
          event: e.event,
          impact: e.impact,
          forecast: e.estimate ?? "—",
        };
      })
    : data.events.map((e) => ({ ...e, key: e.event }));

  return (
    <div data-testid="module-preview-calendar">
      <div className="mb-4 flex items-center justify-between">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-500">
          {live ? "Live economic calendar" : "Simulated calendar — live feed offline"}
        </p>
        <FeedBadge state={cal === null ? "loading" : live ? "live" : "simulated"} testId="calendar-badge" />
      </div>
      <div className="space-y-3">
        {rows.map((ev) => (
          <div key={ev.key} className="flex items-center gap-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
            <div className="w-14 shrink-0 text-center">
              <p className="font-mono text-sm font-semibold text-white">{ev.time}</p>
              <p className="font-mono text-[10px] text-slate-500">{ev.currency}</p>
            </div>
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                ev.impact === "High" ? "bg-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.6)]" : "bg-amber-400"
              }`}
            />
            <p className="flex-1 text-sm text-slate-200">{ev.event}</p>
            <div className="text-right font-mono text-[10px] uppercase tracking-[0.12em] text-slate-500">
              Forecast
              <p className="text-xs text-slate-300">{ev.forecast}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const PREVIEWS = {
  overview: OverviewPreview,
  liquidity: LiquidityPreview,
  news: NewsPreview,
  heatmap: HeatmapPreview,
  calendar: CalendarPreview,
};

export const Modules = () => {
  const [active, setActive] = useState("overview");
  const { categories } = useQuotes();
  const current = modules.find((m) => m.id === active);
  const Preview = PREVIEWS[active];
  const LIVE_MODULES = { news: categories.news, calendar: categories.calendar };
  const liveState = LIVE_MODULES[active] || "simulated";

  return (
    <section id="modules" className="relative py-20 sm:py-28" data-testid="modules-section">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          overline="Coming soon"
          title="Five modules, one foundation"
          sub="Each preview below shows the real layout and UI states the dashboard will ship with — running on simulated data until live feeds connect."
        />

        <Reveal className="mt-12">
          <div className="flex gap-2 overflow-x-auto pb-2" role="tablist" aria-label="Module previews">
            {modules.map((m) => (
              <button
                key={m.id}
                data-testid={`module-tab-${m.id}`}
                role="tab"
                aria-selected={active === m.id}
                onClick={() => setActive(m.id)}
                className={`whitespace-nowrap rounded-full border px-5 py-2.5 text-sm font-medium transition-all duration-300 ${
                  active === m.id
                    ? "border-amber-500/40 bg-amber-500/[0.12] text-amber-300"
                    : "border-white/[0.08] bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-slate-200"
                }`}
              >
                {m.name}
              </button>
            ))}
          </div>
        </Reveal>

        <Reveal delay={0.1} className="mt-6">
          <div className="panel-glass glow-amber rounded-3xl p-5 sm:p-8" data-testid="module-preview-panel">
            <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.07] pb-5">
              <div className="mr-auto">
                <h3 className="font-display text-xl font-semibold tracking-tight text-white">
                  {current.name}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">{current.tagline}</p>
              </div>
              <span className="rounded-full border border-amber-500/30 bg-amber-500/[0.08] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-amber-400">
                Coming soon
              </span>
              <FeedBadge state={liveState} testId="module-header-badge" />
            </div>

            <div className="min-h-[320px] pt-5">
              <AnimatePresence mode="wait">
                <motion.div
                  key={active}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.35 }}
                >
                  <p className="mb-6 max-w-2xl text-sm leading-relaxed text-slate-400">
                    {current.description}
                  </p>
                  <Preview data={current} />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
};
