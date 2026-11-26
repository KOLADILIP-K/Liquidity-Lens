const STYLES = {
  live: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  delayed: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  simulated: "border-white/10 bg-white/[0.04] text-slate-500",
  loading: "border-white/10 bg-white/[0.04] text-slate-400",
  unavailable: "border-rose-500/30 bg-rose-500/10 text-rose-400",
};

const LABELS = {
  live: "Live",
  delayed: "Delayed 15m",
  simulated: "Simulated",
  loading: "Connecting…",
  unavailable: "Unavailable",
};

export const FeedBadge = ({ state = "simulated", testId }) => (
  <span
    data-testid={testId}
    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.16em] ${STYLES[state] ?? STYLES.simulated}`}
  >
    {(state === "live" || state === "delayed") && (
      <span className={`h-1 w-1 rounded-full ${state === "live" ? "bg-emerald-400 animate-pulse-node" : "bg-amber-400"}`} />
    )}
    {LABELS[state] ?? state}
  </span>
);
