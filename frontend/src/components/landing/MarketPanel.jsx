import { motion } from "framer-motion";
import { TrendingUp, TrendingDown } from "lucide-react";

const Sparkline = ({ positive }) => (
  <svg viewBox="0 0 96 28" className="h-7 w-full" fill="none" aria-hidden="true">
    <polyline
      points={positive ? "0,22 14,18 28,20 42,12 56,14 70,7 84,9 96,3" : "0,8 14,11 28,9 42,15 56,13 70,19 84,17 96,23"}
      stroke={positive ? "#10B981" : "#F43F5E"}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity="0.85"
    />
  </svg>
);

export const MarketPanel = ({
  symbol,
  market,
  price,
  delta,
  positive,
  note,
  rotateX = 0,
  rotateY = 0,
  delay = 0,
  floatDelay = "0s",
  className = "",
}) => (
  <motion.div
    initial={{ opacity: 0, y: 56, rotateX, rotateY }}
    animate={{ opacity: 1, y: 0, rotateX, rotateY }}
    transition={{ duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] }}
    className={`absolute ${className}`}
    data-testid={`hero-panel-${symbol.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
  >
    <div
      className="panel-metal glow-amber animate-float rounded-2xl p-4 sm:p-5"
      style={{ animationDelay: floatDelay }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-base font-bold tracking-tight text-white sm:text-lg">
            {symbol}
          </p>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
            {market}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-1 font-mono text-[11px] font-medium ${
            positive
              ? "bg-emerald-500/10 text-emerald-400"
              : "bg-rose-500/10 text-rose-400"
          }`}
        >
          {positive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
          {delta}
        </span>
      </div>
      <p className="mt-2 font-mono text-xl font-semibold tracking-tight text-white sm:text-2xl">
        {price}
      </p>
      <div className="mt-1.5 opacity-70">
        <Sparkline positive={positive} />
      </div>
      <div className="mt-2.5 flex items-center gap-1.5 border-t border-white/[0.07] pt-2.5">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
        <p className="truncate font-mono text-[10px] text-amber-200/80">{note}</p>
      </div>
    </div>
  </motion.div>
);
