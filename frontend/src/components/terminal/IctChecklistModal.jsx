import React, { useState } from "react";
import { X, CheckCircle2, AlertCircle, ArrowUpRight, ArrowDownRight, Layers, Compass, HelpCircle } from "lucide-react";

export const IctChecklistModal = ({ open, onClose, symbol, checklistData = {} }) => {
  if (!open) return null;

  const normSym = symbol.replace("/", "").replace(" ", "");
  const instKey =
    normSym.includes("NIFTY") ? "NIFTY 50" :
    normSym.includes("BTC") ? "BTCUSD" :
    normSym.includes("ETH") ? "ETHUSD" :
    normSym.includes("XAU") ? "XAUUSD" :
    normSym.includes("XAG") ? "XAGUSD" : "NIFTY 50";

  const cl = checklistData[instKey] || checklistData["NIFTY 50"] || {};
  const levels = cl.all_levels || {};

  const behaviors = [
    {
      name: "1. Sweep",
      badge: "LIQUIDITY RUN",
      desc: "Price quickly pierces the designated level (stops taken) and aggressively rejects/reclaims back inside within 1–3 bars.",
      active: cl.active_behavior === "Sweep",
      action: "High-probability mean reversion trade entry in opposite direction of the sweep.",
    },
    {
      name: "2. Acceptance",
      badge: "EXPANSION",
      desc: "Price trades beyond the level and closes consecutively outside with sustained volume expansion and no immediate wick rejection.",
      active: cl.active_behavior === "Acceptance",
      action: "Trend continuation regime. Do not fade; trade in breakout direction on shallow pullbacks.",
    },
    {
      name: "3. Reaction",
      badge: "DEFENSE",
      desc: "Price approaches resting liquidity and bounces directly without taking out the extreme high/low.",
      active: cl.active_behavior === "Reaction",
      action: "Indicates active limit order defense. Wait for secondary sweep or break of structure.",
    },
    {
      name: "4. Magnet",
      badge: "ACCELERATION",
      desc: "Price rapidly accelerates toward an unmitigated pool or multi-level confluence cluster with expanding bar velocity.",
      active: cl.active_behavior === "Magnet",
      action: "Use the resting pool as a take-profit target for ongoing trend trades.",
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm select-none font-mono">
      <div className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-white/[0.09] bg-[#0A0D14] p-5 shadow-2xl sm:p-6 text-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/20 text-amber-400">
              <Compass className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-wide">
                LIQUIDITY POINTS REFERENCE & 4-BEHAVIOR CHECKLIST
              </h2>
              <p className="text-[11px] text-slate-400">
                Institutional Section 6 Framework · {symbol} ({instKey})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 text-slate-400 hover:border-white/20 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Section 1: Designated High-Timeframe Levels */}
        <div className="mt-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
              1. Designated HTF Liquidity Points (No Look-Ahead)
            </span>
            <span className="text-[10px] text-slate-400">
              ATR14: {cl.atr ? cl.atr.toFixed(1) : "57.7"} pts
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            {/* PDH */}
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-rose-400">PDH</span>
                <span className="rounded bg-rose-500/20 px-1 text-[9px] text-rose-300">BSL</span>
              </div>
              <p className="mt-1 font-tickermono text-base font-bold text-white">
                {levels.PDH ? levels.PDH.toFixed(2) : "—"}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400">Previous Day High</p>
            </div>

            {/* PDL */}
            <div className="rounded-xl border border-teal-500/30 bg-teal-500/5 p-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-teal-400">PDL</span>
                <span className="rounded bg-teal-500/20 px-1 text-[9px] text-teal-300">SSL</span>
              </div>
              <p className="mt-1 font-tickermono text-base font-bold text-white">
                {levels.PDL ? levels.PDL.toFixed(2) : "—"}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400">Previous Day Low</p>
            </div>

            {/* PWH */}
            <div className="rounded-xl border border-purple-500/30 bg-purple-500/5 p-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-purple-400">PWH</span>
                <span className="rounded bg-purple-500/20 px-1 text-[9px] text-purple-300">Med BSL</span>
              </div>
              <p className="mt-1 font-tickermono text-base font-bold text-white">
                {levels.PWH ? levels.PWH.toFixed(2) : "—"}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400">Previous Week High</p>
            </div>

            {/* PWL */}
            <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-cyan-400">PWL</span>
                <span className="rounded bg-cyan-500/20 px-1 text-[9px] text-cyan-300">Med SSL</span>
              </div>
              <p className="mt-1 font-tickermono text-base font-bold text-white">
                {levels.PWL ? levels.PWL.toFixed(2) : "—"}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400">Previous Week Low</p>
            </div>

            {/* PMH */}
            <div className="rounded-xl border border-orange-500/30 bg-orange-500/5 p-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-orange-400">PMH</span>
                <span className="rounded bg-orange-500/20 px-1 text-[9px] text-orange-300">High BSL</span>
              </div>
              <p className="mt-1 font-tickermono text-base font-bold text-white">
                {levels.PMH ? levels.PMH.toFixed(2) : "—"}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400">Previous Month High</p>
            </div>

            {/* PML */}
            <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sky-400">PML</span>
                <span className="rounded bg-sky-500/20 px-1 text-[9px] text-sky-300">High SSL</span>
              </div>
              <p className="mt-1 font-tickermono text-base font-bold text-white">
                {levels.PML ? levels.PML.toFixed(2) : "—"}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400">Previous Month Low</p>
            </div>
          </div>
        </div>

        {/* Section 2: The 4 Designated Price Behaviors */}
        <div className="mt-6 border-t border-white/[0.08] pt-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">
              2. The 4 Designated Price Behaviors (PDF Section 3)
            </span>
            <span className="text-[10px] text-slate-400">
              Active: <strong className="text-emerald-400">{cl.active_behavior || "Sweep"}</strong>
            </span>
          </div>

          <div className="mt-3 space-y-2.5">
            {behaviors.map((b) => (
              <div
                key={b.name}
                className={`rounded-xl border p-3 transition-all ${
                  b.active
                    ? "border-emerald-500/60 bg-emerald-500/10 shadow-[0_0_15px_rgba(16,185,129,0.15)]"
                    : "border-white/[0.06] bg-white/[0.02]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white">{b.name}</span>
                    <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                      b.active ? "bg-emerald-500/30 text-emerald-300" : "bg-white/10 text-slate-400"
                    }`}>
                      {b.badge}
                    </span>
                  </div>
                  {b.active && (
                    <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" /> CURRENT BEHAVIOR
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">{b.desc}</p>
                <div className="mt-2 rounded border border-white/[0.05] bg-black/40 p-2 text-[10px] text-slate-400">
                  <strong className="text-amber-400">Trading Action:</strong> {b.action}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Section 3: Confluence Clusters */}
        <div className="mt-6 border-t border-white/[0.08] pt-5">
          <span className="text-xs font-bold uppercase tracking-wider text-purple-400">
            3. Active Confluence Clusters (Within 0.35 ATR)
          </span>

          <div className="mt-2.5 space-y-2">
            {(cl.active_clusters && cl.active_clusters.length > 0) ? (
              cl.active_clusters.map((c, idx) => (
                <div key={idx} className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5 text-xs">
                  <span className="font-semibold text-slate-200">{c.name || `Cluster #${idx + 1}`}</span>
                  <div className="flex items-center gap-3">
                    <span className="font-tickermono text-amber-400">{c.price ? c.price.toFixed(2) : "—"}</span>
                    <span className="rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] text-purple-300">Weight: {c.weight || "2.5"}</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 text-center text-xs text-slate-500">
                No overlapping confluence clusters within 0.35 ATR currently active.
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 flex justify-end border-t border-white/[0.08] pt-4">
          <button
            onClick={onClose}
            className="rounded-xl border border-white/10 bg-white/[0.05] px-4 py-2 text-xs font-bold text-white hover:bg-white/[0.1] transition-colors"
          >
            Close Checklist
          </button>
        </div>
      </div>
    </div>
  );
};
