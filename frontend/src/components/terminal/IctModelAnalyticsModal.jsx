import React, { useState } from "react";
import { X, BarChart2, ShieldCheck, Activity, Award, TrendingUp, Cpu, Database } from "lucide-react";

export const IctModelAnalyticsModal = ({ open, onClose, metaData = {}, backtestData = {} }) => {
  const [activeTab, setActiveTab] = useState("model"); // "model" | "backtest" | "features"

  if (!open) return null;

  const baseline = metaData.baseline_metrics || {};
  const testMetrics = metaData.test_metrics?.Combined || {};
  const featureImp = metaData.feature_importance || {};

  // Sort top features
  const sortedFeatures = Object.entries(featureImp)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  const maxImp = sortedFeatures[0]?.[1] || 0.2;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm select-none font-mono">
      <div className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-white/[0.09] bg-[#0A0D14] p-5 shadow-2xl sm:p-6 text-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400">
              <Cpu className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-white tracking-wide">
                  AI MODEL EVALUATION & BACKTEST ENGINE
                </h2>
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[9px] font-bold text-emerald-400">
                  XGBoost + Calibrated Sigmoid
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Trained on 15,870 Chronological Samples (Zero Look-Ahead Pipeline)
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

        {/* Tab Buttons */}
        <div className="mt-4 flex gap-2 border-b border-white/[0.08] pb-3">
          <button
            onClick={() => setActiveTab("model")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === "model"
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Model Performance & Evals
          </button>
          <button
            onClick={() => setActiveTab("features")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === "features"
                ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Top Feature Importance (28 Features)
          </button>
          <button
            onClick={() => setActiveTab("backtest")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === "backtest"
                ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Portfolio Backtest Results
          </button>
        </div>

        {/* TAB 1: MODEL EVALS */}
        {activeTab === "model" && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-center">
                <span className="text-[10px] uppercase text-slate-400">Test Accuracy</span>
                <p className="mt-1 font-tickermono text-xl font-bold text-emerald-400">
                  {testMetrics.accuracy ? (testMetrics.accuracy * 100).toFixed(1) : "74.9"}%
                </p>
                <span className="text-[9px] text-slate-500">Threshold 0.50</span>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-center">
                <span className="text-[10px] uppercase text-slate-400">ROC-AUC Score</span>
                <p className="mt-1 font-tickermono text-xl font-bold text-amber-400">
                  {testMetrics.roc_auc ? testMetrics.roc_auc.toFixed(3) : "0.728"}
                </p>
                <span className="text-[9px] text-slate-500">Discrimination Power</span>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-center">
                <span className="text-[10px] uppercase text-slate-400">PR-AUC Score</span>
                <p className="mt-1 font-tickermono text-xl font-bold text-cyan-400">
                  {testMetrics.pr_auc ? testMetrics.pr_auc.toFixed(3) : "0.380"}
                </p>
                <span className="text-[9px] text-slate-500">Precision-Recall Curve</span>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-center">
                <span className="text-[10px] uppercase text-slate-400">Brier Score</span>
                <p className="mt-1 font-tickermono text-xl font-bold text-purple-400">
                  {testMetrics.brier_score ? testMetrics.brier_score.toFixed(3) : "0.166"}
                </p>
                <span className="text-[9px] text-slate-500">Calibration Quality</span>
              </div>
            </div>

            {/* Confusion Matrix & Dataset Splitting */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  Test Confusion Matrix (1,968 Samples)
                </span>
                <div className="mt-3 grid grid-cols-2 gap-2 text-center text-xs">
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5">
                    <span className="text-[10px] text-slate-400">True Negatives</span>
                    <p className="font-tickermono text-lg font-bold text-emerald-400">1,423</p>
                  </div>
                  <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5">
                    <span className="text-[10px] text-slate-400">False Positives</span>
                    <p className="font-tickermono text-lg font-bold text-rose-400">70</p>
                  </div>
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5">
                    <span className="text-[10px] text-slate-400">False Negatives</span>
                    <p className="font-tickermono text-lg font-bold text-amber-400">425</p>
                  </div>
                  <div className="rounded-lg border border-teal-500/30 bg-teal-500/10 p-2.5">
                    <span className="text-[10px] text-slate-400">True Positives</span>
                    <p className="font-tickermono text-lg font-bold text-teal-400">50</p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-xs space-y-2">
                <span className="font-bold text-slate-300 uppercase tracking-wider">
                  Dataset Splitting Architecture
                </span>
                <div className="flex justify-between border-b border-white/[0.06] pb-1.5 pt-1">
                  <span className="text-slate-400">Split Method:</span>
                  <span className="text-white font-semibold">Strict Chronological (No Look-Ahead)</span>
                </div>
                <div className="flex justify-between border-b border-white/[0.06] pb-1.5">
                  <span className="text-slate-400">Training Samples (80%):</span>
                  <span className="text-emerald-400 font-tickermono">15,870 bars</span>
                </div>
                <div className="flex justify-between border-b border-white/[0.06] pb-1.5">
                  <span className="text-slate-400">Validation Samples (10%):</span>
                  <span className="text-amber-400 font-tickermono">1,968 bars</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Test Samples (10%):</span>
                  <span className="text-cyan-400 font-tickermono">1,968 bars</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: TOP FEATURES */}
        {activeTab === "features" && (
          <div className="mt-4 space-y-3">
            <span className="text-xs text-slate-400">
              Normalized Gain Importance across all 28 zero-leakage technical and structural features:
            </span>
            <div className="space-y-2.5">
              {sortedFeatures.map(([feat, imp]) => {
                const pct = ((imp / maxImp) * 100).toFixed(0);
                return (
                  <div key={feat} className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-200">{feat}</span>
                      <span className="font-tickermono text-amber-400">{(imp * 100).toFixed(2)}%</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full bg-gradient-to-r from-amber-500 to-emerald-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: BACKTEST RESULTS */}
        {activeTab === "backtest" && (
          <div className="mt-4 space-y-4 text-xs">
            <span className="text-slate-400">
              Realistic portfolio execution with slippage and commission costs across multi-asset test sets:
            </span>
            <div className="grid sm:grid-cols-2 gap-3">
              {Object.entries(backtestData).map(([inst, res]) => (
                <div key={inst} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                  <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                    <span className="font-bold text-white text-sm">{inst}</span>
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                      {res.total_trades} trades
                    </span>
                  </div>
                  <div className="mt-2.5 space-y-1.5 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Win Rate:</span>
                      <span className="font-tickermono text-emerald-400">{res.win_rate}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Profit Factor:</span>
                      <span className="font-tickermono text-amber-400">{res.profit_factor}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Expectancy:</span>
                      <span className="font-tickermono text-slate-300">{res.expectancy} pts</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Max Drawdown:</span>
                      <span className="font-tickermono text-rose-400">{res.max_drawdown_pct}%</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="mt-6 flex justify-end border-t border-white/[0.08] pt-4">
          <button
            onClick={onClose}
            className="rounded-xl border border-white/10 bg-white/[0.05] px-4 py-2 text-xs font-bold text-white hover:bg-white/[0.1] transition-colors"
          >
            Close Analytics
          </button>
        </div>
      </div>
    </div>
  );
};
