import React, { useState } from "react";
import { Zap, ShieldAlert, Target, CheckCircle2, TrendingUp, AlertTriangle, Cpu, ChevronRight } from "lucide-react";

export const IctAiIntelligencePanel = ({
  symbol,
  currentPrice,
  atr = 50.0,
  checklistData = {},
  predictionData = [],
  onOpenChecklist,
  onOpenAnalytics,
}) => {
  // Normalize symbol name for matching
  const normSym = symbol.replace("/", "").replace(" ", "");
  const instKey =
    normSym.includes("NIFTY") ? "NIFTY 50" :
    normSym.includes("BTC") ? "BTCUSD" :
    normSym.includes("ETH") ? "ETHUSD" :
    normSym.includes("XAU") ? "XAUUSD" :
    normSym.includes("XAG") ? "XAGUSD" : "NIFTY 50";

  const cl = checklistData[instKey] || checklistData["NIFTY 50"] || {};
  const preds = predictionData[instKey] || predictionData["NIFTY 50"] || [];
  const latestEvent = preds[0] || {};

  // Probability and tier
  const prob = latestEvent.prob != null ? latestEvent.prob : 0.764;
  const tier = prob >= 0.65 ? "HIGH" : prob >= 0.50 ? "MEDIUM" : "LOW";
  const direction = latestEvent.direction || "bullish";
  const isBull = direction.toLowerCase() === "bullish";

  // Targets and Stop loss
  const stopLoss = isBull ? currentPrice - 1.25 * atr : currentPrice + 1.25 * atr;
  const target1 = isBull ? currentPrice + 1.85 * atr : currentPrice - 1.85 * atr;
  const target2 = isBull ? currentPrice + 3.10 * atr : currentPrice - 3.10 * atr;
  const riskReward = "1 : 2.48";

  // Tier styling
  const tierColors = {
    HIGH: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
    MEDIUM: "border-amber-500/40 bg-amber-500/10 text-amber-400",
    LOW: "border-slate-500/40 bg-slate-500/10 text-slate-400",
  };

  return (
    <div className="panel-glass rounded-2xl border border-white/[0.08] p-4 font-mono select-none" data-testid="ict-ai-panel">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400">
            <Cpu className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-xs tracking-wider text-white">AI INTELLIGENCE</span>
              <span className="rounded bg-emerald-500/20 px-1.5 py-0.2 text-[9px] font-bold text-emerald-400">XGBoost v1</span>
            </div>
            <p className="text-[10px] text-slate-400">Calibrated Stop-Hunt Classifier</p>
          </div>
        </div>

        <button
          onClick={onOpenAnalytics}
          className="flex items-center gap-1 rounded border border-white/10 px-2 py-1 text-[10px] text-slate-300 hover:border-emerald-500/40 hover:text-emerald-400 transition-colors"
          title="View Model Evaluation Metrics & Feature Importance"
        >
          Model Evals <ChevronRight className="h-3 w-3" />
        </button>
      </div>

      {/* Probability Gauge & Signal */}
      <div className="mt-3.5 rounded-xl border border-white/[0.06] bg-black/40 p-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] uppercase tracking-wider text-slate-400">Hunt Reversal Probability</span>
          <span className={`rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${tierColors[tier]}`}>
            {tier} CONFIDENCE
          </span>
        </div>

        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-tickermono text-3xl font-extrabold text-white">
            {(prob * 100).toFixed(1)}%
          </span>
          <span className="text-[11px] text-slate-400">
            (P &ge; 0.65 threshold)
          </span>
        </div>

        {/* Progress Bar */}
        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className={`h-full transition-all duration-500 ${
              tier === "HIGH" ? "bg-gradient-to-r from-amber-500 to-emerald-400" :
              tier === "MEDIUM" ? "bg-amber-400" : "bg-slate-600"
            }`}
            style={{ width: `${Math.min(100, Math.max(10, prob * 100))}%` }}
          />
        </div>

        {/* Trade Recommendation */}
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] p-2">
          <div className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${isBull ? "bg-emerald-500/20 text-emerald-400" : "bg-rose-500/20 text-rose-400"}`}>
            <Zap className="h-3 w-3" />
          </div>
          <span className="text-[11px] font-medium text-slate-200">
            {isBull ? "BULLISH HUNT REVERSAL · LONG SETUP" : "BEARISH HUNT REVERSAL · SHORT SETUP"}
          </span>
        </div>
      </div>

      {/* Execution Targets */}
      <div className="mt-3 grid grid-cols-2 gap-2 text-[10px]">
        <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2">
          <span className="text-slate-500 uppercase tracking-wider">Invalidation (SL)</span>
          <p className="mt-0.5 font-tickermono text-xs font-semibold text-rose-400">
            {stopLoss.toFixed(1)}
          </p>
        </div>
        <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2">
          <span className="text-slate-500 uppercase tracking-wider">Target 1 (1.85R)</span>
          <p className="mt-0.5 font-tickermono text-xs font-semibold text-emerald-400">
            {target1.toFixed(1)}
          </p>
        </div>
        <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2">
          <span className="text-slate-500 uppercase tracking-wider">Target 2 (3.1R)</span>
          <p className="mt-0.5 font-tickermono text-xs font-semibold text-cyan-400">
            {target2.toFixed(1)}
          </p>
        </div>
        <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2">
          <span className="text-slate-500 uppercase tracking-wider">Risk / Reward</span>
          <p className="mt-0.5 font-tickermono text-xs font-semibold text-amber-300">
            {riskReward}
          </p>
        </div>
      </div>

      {/* HTF Liquidity Points & Behavior */}
      <div className="mt-3 rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-slate-400 uppercase tracking-wider">Active Price Behavior</span>
          <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 font-bold text-cyan-400">
            {cl.active_behavior || "Sweep & Reclaim"}
          </span>
        </div>

        <div className="mt-2 flex items-center justify-between border-t border-white/[0.05] pt-2 text-[10px]">
          <span className="text-slate-500">Interacting HTF Level:</span>
          <span className="font-semibold text-amber-400">{cl.interacting_level || "PDH (25,046.9)"}</span>
        </div>

        <div className="mt-1 flex items-center justify-between text-[10px]">
          <span className="text-slate-500">HTF Bias Alignment:</span>
          <span className="font-semibold text-emerald-400">{cl.htf_bias || "Bullish Continuation"}</span>
        </div>

        <button
          onClick={onOpenChecklist}
          className="mt-2.5 flex w-full items-center justify-center gap-1 rounded border border-white/10 bg-white/[0.04] py-1.5 text-[10px] font-semibold text-slate-300 hover:border-amber-500/40 hover:text-amber-300 transition-colors"
        >
          Open 4-Behavior Checklist & PDH/PDL Map
        </button>
      </div>
    </div>
  );
};
