import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X, TrendingUp, TrendingDown } from "lucide-react";
import { instrumentBySymbol, formatRegPrice, sampleChange } from "@/data/registry";
import { useQuotes, signedPct } from "@/lib/quotesContext";
import { FeedBadge } from "./FeedBadge";
import { formatPrice } from "@/lib/marketEngine";

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");

const InstrumentRow = ({ symbol }) => {
  const { quotes } = useQuotes();
  const rec = instrumentBySymbol[symbol];
  if (!rec) return null;
  const q = quotes[symbol];
  const live = q && q.price != null;
  const chg =
    live && q.changePct != null
      ? { pct: signedPct(q.changePct), positive: q.changePct >= 0 }
      : sampleChange(symbol);
  return (
    <div
      data-testid={`market-modal-row-${slug(symbol)}`}
      className="flex items-center justify-between gap-3 py-2.5"
    >
      <div className="min-w-0">
        <p className="font-ticker text-sm font-semibold tracking-wide text-white">{symbol}</p>
        <p className="truncate text-[11px] text-slate-500">{rec.name}</p>
      </div>
      <div className="flex shrink-0 items-center gap-3 text-right">
        <span className="font-tickermono text-sm text-slate-200">
          {live ? formatPrice(symbol, q.price) : formatRegPrice(symbol)}
        </span>
        <span
          className={`inline-flex w-[76px] items-center justify-end gap-1 font-tickermono text-[11px] ${
            chg.positive ? "text-emerald-400" : "text-rose-400"
          }`}
        >
          {chg.positive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
          {chg.pct}
        </span>
      </div>
    </div>
  );
};

export const MarketModal = ({ market, onClose }) => {
  const reduced = useReducedMotion();
  const closeRef = useRef(null);
  const { quotes, categories } = useQuotes();

  useEffect(() => {
    if (!market) return;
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
  }, [market, onClose]);

  const totalCount = market
    ? market.groups
      ? market.groups.reduce((n, g) => n + g.symbols.length, 0)
      : market.symbols.length
    : 0;

  return createPortal(
    <AnimatePresence>
      {market && (
        <motion.div
          key="market-modal"
          className="fixed inset-0 z-[90] flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          data-testid={`market-modal-${slug(market.name)}`}
        >
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onClose}
            data-testid="market-modal-backdrop"
            aria-hidden="true"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`${market.name} overview — simulated data`}
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 18 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="panel-glass glow-amber relative flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl"
          >
            <div className="shrink-0 p-6 pb-0 sm:px-8 sm:pt-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-2xl font-bold tracking-tight text-white">
                    {market.name}
                  </h3>
                  <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.2em] text-slate-500">
                    {market.category} · {totalCount} instruments
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <FeedBadge
                    state={
                      market && market.symbols && market.symbols.some((s) => quotes[s]?.price != null)
                        ? "live"
                        : "simulated"
                    }
                    testId="market-modal-badge"
                  />
                  <button
                    ref={closeRef}
                    data-testid="market-modal-close"
                    onClick={onClose}
                    aria-label="Close market overview"
                    className="rounded-full border border-white/10 p-2 text-slate-400 transition-colors hover:border-amber-500/40 hover:text-amber-400"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-slate-400">{market.note}</p>
              <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.16em] text-amber-200/70">
                {market.session}
              </p>
            </div>

            <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-6 py-4 sm:px-8">
              {market.groups ? (
                market.groups.map((group) => (
                  <div key={group.label} className="mb-4">
                    <p className="sticky top-0 border-b border-white/[0.07] bg-[#0e121b] py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-amber-500/80">
                      {group.label} · {group.symbols.length}
                    </p>
                    <div className="divide-y divide-white/[0.05]">
                      {group.symbols.map((symbol) => (
                        <InstrumentRow key={symbol} symbol={symbol} />
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                <div className="divide-y divide-white/[0.05] border-t border-white/[0.07]">
                  {market.symbols.map((symbol) => (
                    <InstrumentRow key={symbol} symbol={symbol} />
                  ))}
                </div>
              )}
            </div>

            <p className="shrink-0 border-t border-white/[0.07] px-6 py-4 text-[11px] leading-relaxed text-slate-600 sm:px-8">
              Sample quotes for design preview only — not live market data, and no
              displayed level guarantees any market move.
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
