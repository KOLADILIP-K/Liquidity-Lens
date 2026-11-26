import { useState } from "react";
import { useReducedMotion } from "framer-motion";
import { TrendingUp, TrendingDown, Zap } from "lucide-react";
import { HoverDetailCard } from "./HoverDetailCard";
import { tickerItems, tickerAlerts, instrumentDetails } from "@/data/simulated";
import { useQuotes, signedPct, applyLiveQuote } from "@/lib/quotesContext";
import { formatPrice } from "@/lib/marketEngine";

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");

const TickerRow = ({ duplicate = false, onOpenChange }) => {
  const { quotes } = useQuotes();
  return (
    <div className="flex shrink-0 items-center" aria-hidden={duplicate || undefined}>
      {tickerItems.map((item) => {
        const q = quotes[item.symbol];
        const live = q && q.price != null;
        const price = live ? formatPrice(item.symbol, q.price) : item.price;
        const delta = live && q.changePct != null ? signedPct(q.changePct) : item.delta;
        const positive = live && q.changePct != null ? q.changePct >= 0 : item.positive;
        const detail = applyLiveQuote(
          instrumentDetails[item.symbol],
          q,
          (p) => formatPrice(item.symbol, p)
        );
        return (
          <HoverDetailCard
            key={item.symbol}
            detail={detail}
            testId={`detail-card-${slug(item.symbol)}${duplicate ? "-dup" : ""}`}
            triggerTestId={`ticker-item-${slug(item.symbol)}${duplicate ? "-dup" : ""}`}
            tabIndex={duplicate ? -1 : 0}
            onOpenChange={onOpenChange}
            className="mx-1 flex cursor-pointer items-center gap-2.5 rounded-xl px-5 py-1.5 transition-colors duration-200 hover:bg-white/[0.05] focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500/50"
          >
            <span className="font-ticker text-sm font-semibold tracking-wide text-white">
              {item.symbol}
            </span>
            <span className="font-tickermono text-xs text-slate-400">{price}</span>
            <span
              className={`flex items-center gap-1 font-tickermono text-[11px] ${
                positive ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {positive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
              {delta}
            </span>
          </HoverDetailCard>
        );
      })}
      {tickerAlerts.map((alert) => (
        <span key={alert} className="flex items-center gap-2 px-7">
          <Zap className="h-3 w-3 text-amber-500/70" />
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-amber-500/70">
            {alert}
          </span>
        </span>
      ))}
    </div>
  );
};

export const TickerMarquee = () => {
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();
  const { quotes } = useQuotes();

  const liveCount = tickerItems.filter((t) => quotes[t.symbol]).length;
  const label =
    liveCount === 0
      ? "Simulated"
      : liveCount === tickerItems.length
        ? "Live"
        : "Live + simulated";

  return (
    <section
      data-testid="ticker-marquee"
      className="relative border-y border-white/[0.06] bg-[#0B0F17]/60"
      aria-label="Market ticker"
    >
      {reduced ? (
        <div className="overflow-x-auto py-4" data-testid="ticker-static-row">
          <div className="flex w-max">
            <TickerRow onOpenChange={() => {}} />
          </div>
        </div>
      ) : (
        <div className="mask-fade-x overflow-hidden py-4">
          <div
            className={`ticker-track animate-marquee flex w-max ${
              paused ? "ticker-paused" : ""
            }`}
            style={{ animationDuration: "115s" }}
          >
            <TickerRow onOpenChange={setPaused} />
            <TickerRow duplicate onOpenChange={setPaused} />
          </div>
        </div>
      )}
      <span
        data-testid="ticker-feed-label"
        className={`absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.2em] sm:block ${
          liveCount === 0
            ? "border-white/10 bg-[#06080C] text-slate-500"
            : "border-emerald-500/30 bg-[#06080C] text-emerald-400"
        }`}
      >
        {label}
      </span>
    </section>
  );
};
