import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Search, Star, X, Clock3, Check } from "lucide-react";
import {
  INSTRUMENTS,
  SELECTOR_CATEGORIES,
  CATEGORY_LABELS,
  formatRegPrice,
  instrumentBySymbol,
} from "@/data/registry";
import { useInstrument } from "@/lib/instrumentContext";

const ORIGINAL_DATA_SYMBOLS = new Set(["NIFTY 50", "XAU/USD", "XAG/USD", "BTC/USD", "ETH/USD"]);

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export const InstrumentSelector = ({ open, onClose, onSelect, testIdPrefix = "selector" }) => {
  const { symbol: currentSymbol, favorites, toggleFavorite, recents } = useInstrument();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("index");
  const searchRef = useRef(null);
  const reduced = useReducedMotion();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const focusTimer = setTimeout(() => searchRef.current?.focus(), 80);
    window.__lenis?.stop();
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(focusTimer);
      window.__lenis?.start();
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      return INSTRUMENTS.filter(
        (i) => i.symbol.toLowerCase().includes(q) || i.name.toLowerCase().includes(q)
      ).slice(0, 60);
    }
    if (tab === "favorites") {
      return INSTRUMENTS.filter((i) => favorites.includes(i.symbol));
    }
    return INSTRUMENTS.filter((i) => i.category === tab).sort((a, b) =>
      a.symbol.localeCompare(b.symbol)
    );
  }, [query, tab, favorites]);

  const recentInstruments = useMemo(
    () =>
      recents
        .map((s) => instrumentBySymbol[s])
        .filter(Boolean)
        .slice(0, 6),
    [recents]
  );

  const pick = (s) => {
    onSelect(s);
    onClose();
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="instrument-selector"
          className="fixed inset-0 z-[90] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          data-testid={`${testIdPrefix}-modal`}
        >
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onClose}
            data-testid={`${testIdPrefix}-backdrop`}
            aria-hidden="true"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Instrument selector"
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 14 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="panel-glass glow-amber relative flex h-[78vh] max-h-[640px] w-full max-w-2xl flex-col overflow-hidden rounded-2xl"
          >
            <div className="flex shrink-0 items-center gap-3 border-b border-white/[0.07] p-4">
              <Search className="h-4 w-4 shrink-0 text-amber-500/80" />
              <input
                ref={searchRef}
                data-testid={`${testIdPrefix}-search-input`}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search 260 instruments — RELIANCE, SOL, JPM…"
                aria-label="Search instruments"
                className="h-9 flex-1 bg-transparent font-tickermono text-sm text-white placeholder:text-slate-600 outline-none"
              />
              <span className="hidden rounded-full border border-white/10 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.18em] text-slate-500 sm:block">
                Simulated
              </span>
              <button
                data-testid={`${testIdPrefix}-close`}
                onClick={onClose}
                aria-label="Close selector"
                className="rounded-full border border-white/10 p-1.5 text-slate-400 transition-colors hover:border-amber-500/40 hover:text-amber-400"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {!query && recentInstruments.length > 0 && (
              <div className="flex shrink-0 items-center gap-2 overflow-x-auto border-b border-white/[0.06] px-4 py-2.5" data-testid={`${testIdPrefix}-recents`}>
                <Clock3 className="h-3 w-3 shrink-0 text-slate-600" />
                {recentInstruments.map((i) => (
                  <button
                    key={i.symbol}
                    data-testid={`${testIdPrefix}-recent-${slug(i.symbol)}`}
                    onClick={() => pick(i.symbol)}
                    className="whitespace-nowrap rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 font-tickermono text-[11px] text-slate-300 transition-colors hover:border-amber-500/30 hover:text-amber-300"
                  >
                    {i.symbol}
                  </button>
                ))}
              </div>
            )}

            {!query && (
              <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-white/[0.06] px-3 py-2" role="tablist" aria-label="Instrument categories">
                {SELECTOR_CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    data-testid={`${testIdPrefix}-tab-${c.id}`}
                    role="tab"
                    aria-selected={tab === c.id}
                    onClick={() => setTab(c.id)}
                    className={`whitespace-nowrap rounded-full px-3.5 py-1.5 font-mono text-[11px] transition-all duration-200 ${
                      tab === c.id
                        ? "bg-amber-500/[0.14] text-amber-300 ring-1 ring-inset ring-amber-500/40"
                        : "text-slate-500 hover:text-slate-300"
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
                <button
                  data-testid={`${testIdPrefix}-tab-favorites`}
                  role="tab"
                  aria-selected={tab === "favorites"}
                  onClick={() => setTab("favorites")}
                  className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 font-mono text-[11px] transition-all duration-200 ${
                    tab === "favorites"
                      ? "bg-amber-500/[0.14] text-amber-300 ring-1 ring-inset ring-amber-500/40"
                      : "text-slate-500 hover:text-slate-300"
                  }`}
                >
                  <Star className="h-3 w-3" /> Favorites · {favorites.length}
                </button>
              </div>
            )}

            <div className="min-h-0 flex-1 overflow-y-auto p-2" data-testid={`${testIdPrefix}-list`}>
              {results.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500" data-testid={`${testIdPrefix}-empty`}>
                  {tab === "favorites" && !query
                    ? "Star instruments to pin them here."
                    : "No instruments match your search."}
                </p>
              ) : (
                results.map((i) => {
                  const isFav = favorites.includes(i.symbol);
                  const isActive = i.symbol === currentSymbol;
                  return (
                    <div
                      key={i.symbol}
                      data-testid={`${testIdPrefix}-row-${slug(i.symbol)}`}
                      className="flex items-center gap-1.5 rounded-xl px-1.5 py-1 transition-colors hover:bg-white/[0.04]"
                    >
                      <button
                        data-testid={`${testIdPrefix}-fav-${slug(i.symbol)}`}
                        onClick={() => toggleFavorite(i.symbol)}
                        aria-label={isFav ? `Remove ${i.symbol} from favorites` : `Add ${i.symbol} to favorites`}
                        aria-pressed={isFav}
                        className="rounded-lg p-2 transition-colors hover:bg-white/[0.06]"
                      >
                        <Star
                          className={`h-3.5 w-3.5 transition-colors ${
                            isFav ? "fill-amber-400 text-amber-400" : "text-slate-600 hover:text-slate-400"
                          }`}
                        />
                      </button>
                      <button
                        data-testid={`${testIdPrefix}-pick-${slug(i.symbol)}`}
                        onClick={() => pick(i.symbol)}
                        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-1.5 py-1.5 text-left"
                      >
                        <span className="w-24 shrink-0 font-tickermono text-[13px] font-semibold text-white">
                          {i.symbol}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-xs text-slate-400">
                          {i.name}
                        </span>
                        <span className="hidden shrink-0 font-tickermono text-[11px] text-slate-500 sm:block">
                          {formatRegPrice(i.symbol)}
                        </span>
                        <span className="hidden shrink-0 rounded-full border border-white/[0.08] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-slate-500 md:block">
                          {i.exchange}
                        </span>
                        <span className="hidden shrink-0 rounded-full border border-white/[0.08] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-slate-500 lg:block">
                          {CATEGORY_LABELS[i.category]}
                        </span>
                        {ORIGINAL_DATA_SYMBOLS.has(i.symbol) && (
                          <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/[0.1] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-emerald-400">
                            Original
                          </span>
                        )}
                        {!i.realtime && !ORIGINAL_DATA_SYMBOLS.has(i.symbol) && (
                          <span className="shrink-0 rounded-full border border-amber-500/25 bg-amber-500/[0.06] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-amber-400/80">
                            Delayed
                          </span>
                        )}
                        {isActive && (
                          <span className="flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/[0.08] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-emerald-400">
                            <Check className="h-2.5 w-2.5" /> Active
                          </span>
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="shrink-0 border-t border-white/[0.06] px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-slate-600">
              {results.length} shown · 260 instruments · sample reference prices
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

const instrumentLookup = (s) => INSTRUMENTS.find((i) => i.symbol === s);
