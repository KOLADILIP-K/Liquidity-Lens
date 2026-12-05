import React from "react";
import { X, Sliders, Check, Trash2, RefreshCw } from "lucide-react";

export const IndicatorLibraryModal = ({
  open,
  onClose,
  config,
  onChangeConfig,
  onResetDefaults,
  onClearAll,
  symbol,
}) => {
  if (!open) return null;

  const toggle = (key) => {
    onChangeConfig({ ...config, [key]: !config[key] });
  };

  const deleteInd = (key, e) => {
    if (e) e.stopPropagation();
    onChangeConfig({ ...config, [key]: false });
  };

  const handleClearAll = () => {
    if (onClearAll) {
      onClearAll();
    } else {
      onChangeConfig({
        showEma9: false,
        showEma21: false,
        showEma58: false,
        showBb25: false,
        showBb30: false,
        showBrcBars: false,
        showBrcLabels: false,
        showClassicPivots: false,
        showFibPivots: false,
        showRsiPane: false,
        showWprPane: false,
        showMacdPane: false,
        showVolume: false,
        showVwap: false,
        showSma50: false,
        showSma200: false,
        showIctKillzones: false,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md animate-in fade-in duration-200"
      data-testid="indicator-library-modal"
    >
      <div className="relative flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-white/10 bg-[#0A0E17] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4 bg-[#080B12]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
              <Sliders className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white">Indicator Library & Settings</h2>
              <p className="font-mono text-[11px] text-slate-400">
                Configure overlay indicators, sub-chart panes, and quantitative engines
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Section 1: Moving Averages */}
          <div className="rounded-xl border border-white/[0.08] bg-[#0E131F]/80 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-400">
                Exponential Moving Averages (EMA)
              </span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#0A0E16] p-2.5">
                <label className="font-mono text-xs text-slate-300 flex items-center gap-2 cursor-pointer flex-1">
                  <span className="h-2 w-2 rounded-full bg-cyan-400" /> EMA 9 (Fast)
                  <input
                    type="checkbox"
                    checked={config.showEma9}
                    onChange={() => toggle("showEma9")}
                    className="sr-only"
                  />
                </label>
                {config.showEma9 ? (
                  <button
                    type="button"
                    onClick={(e) => deleteInd("showEma9", e)}
                    title="Delete EMA 9 from chart"
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono text-rose-400 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3 w-3" /> Del
                  </button>
                ) : (
                  <input
                    type="checkbox"
                    checked={false}
                    onChange={() => toggle("showEma9")}
                    className="rounded border-white/20 bg-black text-amber-500 focus:ring-0"
                  />
                )}
              </div>

              <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#0A0E16] p-2.5">
                <label className="font-mono text-xs text-slate-300 flex items-center gap-2 cursor-pointer flex-1">
                  <span className="h-2 w-2 rounded-full bg-amber-400" /> EMA 21 (Med)
                  <input
                    type="checkbox"
                    checked={config.showEma21}
                    onChange={() => toggle("showEma21")}
                    className="sr-only"
                  />
                </label>
                {config.showEma21 ? (
                  <button
                    type="button"
                    onClick={(e) => deleteInd("showEma21", e)}
                    title="Delete EMA 21 from chart"
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono text-rose-400 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3 w-3" /> Del
                  </button>
                ) : (
                  <input
                    type="checkbox"
                    checked={false}
                    onChange={() => toggle("showEma21")}
                    className="rounded border-white/20 bg-black text-amber-500 focus:ring-0"
                  />
                )}
              </div>

              <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#0A0E16] p-2.5">
                <label className="font-mono text-xs text-slate-300 flex items-center gap-2 cursor-pointer flex-1">
                  <span className="h-2 w-2 rounded-full bg-purple-400" /> EMA 58 (Trend)
                  <input
                    type="checkbox"
                    checked={config.showEma58}
                    onChange={() => toggle("showEma58")}
                    className="sr-only"
                  />
                </label>
                {config.showEma58 ? (
                  <button
                    type="button"
                    onClick={(e) => deleteInd("showEma58", e)}
                    title="Delete EMA 58 from chart"
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono text-rose-400 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3 w-3" /> Del
                  </button>
                ) : (
                  <input
                    type="checkbox"
                    checked={false}
                    onChange={() => toggle("showEma58")}
                    className="rounded border-white/20 bg-black text-amber-500 focus:ring-0"
                  />
                )}
              </div>
            </div>

            {/* Institutional SMAs, VWAP & Volume */}
            <div className="grid gap-2.5 sm:grid-cols-4 pt-1">
              {[
                { key: "showSma50", label: "SMA 50", dot: "bg-emerald-400" },
                { key: "showSma200", label: "SMA 200", dot: "bg-orange-400" },
                { key: "showVwap", label: "VWAP", dot: "bg-pink-400" },
                ...(symbol === "NIFTY 50" ? [] : [{ key: "showVolume", label: "Volume", dot: "bg-slate-400" }]),
              ].map((it) => (
                <div key={it.key} className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#0A0E16] p-2.5">
                  <label className="font-mono text-xs text-slate-300 flex items-center gap-2 cursor-pointer flex-1">
                    <span className={`h-2 w-2 rounded-full ${it.dot}`} /> {it.label}
                    <input
                      type="checkbox"
                      checked={Boolean(config[it.key])}
                      onChange={() => toggle(it.key)}
                      className="sr-only"
                    />
                  </label>
                  {config[it.key] ? (
                    <button
                      type="button"
                      onClick={(e) => deleteInd(it.key, e)}
                      className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono text-rose-400 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3 w-3" /> Del
                    </button>
                  ) : (
                    <input
                      type="checkbox"
                      checked={false}
                      onChange={() => toggle(it.key)}
                      className="rounded border-white/20 bg-black text-amber-500 focus:ring-0"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Section 2: Bollinger Bands */}
          <div className="rounded-xl border border-white/[0.08] bg-[#0E131F]/80 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-sky-400">
                Bollinger Bands (20-Period Basis)
              </span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#0A0E16] p-2.5">
                <label className="font-mono text-xs text-slate-300 flex items-center gap-2 cursor-pointer flex-1">
                  <span className="h-2 w-2 rounded-full bg-sky-400" /> ±2.5σ Volatility Envelope
                  <input
                    type="checkbox"
                    checked={config.showBb25}
                    onChange={() => toggle("showBb25")}
                    className="sr-only"
                  />
                </label>
                {config.showBb25 ? (
                  <button
                    type="button"
                    onClick={(e) => deleteInd("showBb25", e)}
                    title="Delete BB 2.5σ from chart"
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono text-rose-400 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3 w-3" /> Del
                  </button>
                ) : (
                  <input
                    type="checkbox"
                    checked={false}
                    onChange={() => toggle("showBb25")}
                    className="rounded border-white/20 bg-black text-amber-500 focus:ring-0"
                  />
                )}
              </div>

              <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#0A0E16] p-2.5">
                <label className="font-mono text-xs text-slate-300 flex items-center gap-2 cursor-pointer flex-1">
                  <span className="h-2 w-2 rounded-full bg-blue-500" /> ±3.0σ Extreme Outliers
                  <input
                    type="checkbox"
                    checked={config.showBb30}
                    onChange={() => toggle("showBb30")}
                    className="sr-only"
                  />
                </label>
                {config.showBb30 ? (
                  <button
                    type="button"
                    onClick={(e) => deleteInd("showBb30", e)}
                    title="Delete BB 3.0σ from chart"
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono text-rose-400 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3 w-3" /> Del
                  </button>
                ) : (
                  <input
                    type="checkbox"
                    checked={false}
                    onChange={() => toggle("showBb30")}
                    className="rounded border-white/20 bg-black text-amber-500 focus:ring-0"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Section 3: BRC Engine & Candle Coloring */}
          <div className="rounded-xl border border-white/[0.08] bg-[#0E131F]/80 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Big Range Candle (BRC Engine)
              </span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#0A0E16] p-2.5">
                <label className="cursor-pointer flex-1">
                  <div className="font-mono text-xs text-slate-300">Highlight BRC Bars</div>
                  <div className="font-mono text-[10px] text-slate-500">
                    Colors bars with Range ≥ 1.5×ATR14
                  </div>
                  <input
                    type="checkbox"
                    checked={config.showBrcBars}
                    onChange={() => toggle("showBrcBars")}
                    className="sr-only"
                  />
                </label>
                {config.showBrcBars ? (
                  <button
                    type="button"
                    onClick={(e) => deleteInd("showBrcBars", e)}
                    title="Delete BRC Bars highlight"
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono text-rose-400 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3 w-3" /> Del
                  </button>
                ) : (
                  <input
                    type="checkbox"
                    checked={false}
                    onChange={() => toggle("showBrcBars")}
                    className="rounded border-white/20 bg-black text-amber-500 focus:ring-0"
                  />
                )}
              </div>

              <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#0A0E16] p-2.5">
                <label className="cursor-pointer flex-1">
                  <div className="font-mono text-xs text-slate-300">Show BRC Labels</div>
                  <div className="font-mono text-[10px] text-slate-500">
                    Tags Bullish / Bearish / Doji BRC
                  </div>
                  <input
                    type="checkbox"
                    checked={config.showBrcLabels}
                    onChange={() => toggle("showBrcLabels")}
                    className="sr-only"
                  />
                </label>
                {config.showBrcLabels ? (
                  <button
                    type="button"
                    onClick={(e) => deleteInd("showBrcLabels", e)}
                    title="Delete BRC labels"
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono text-rose-400 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3 w-3" /> Del
                  </button>
                ) : (
                  <input
                    type="checkbox"
                    checked={false}
                    onChange={() => toggle("showBrcLabels")}
                    className="rounded border-white/20 bg-black text-amber-500 focus:ring-0"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Section 4: Daily Pivots */}
          <div className="rounded-xl border border-white/[0.08] bg-[#0E131F]/80 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-400">
                Floor & Fibonacci Daily Pivots
              </span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#0A0E16] p-2.5">
                <label className="font-mono text-xs text-slate-300 cursor-pointer flex-1">
                  Classic Floor Pivots (P, R1-R3, S1-S3)
                  <input
                    type="checkbox"
                    checked={config.showClassicPivots}
                    onChange={() => toggle("showClassicPivots")}
                    className="sr-only"
                  />
                </label>
                {config.showClassicPivots ? (
                  <button
                    type="button"
                    onClick={(e) => deleteInd("showClassicPivots", e)}
                    title="Delete Classic Pivots"
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono text-rose-400 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3 w-3" /> Del
                  </button>
                ) : (
                  <input
                    type="checkbox"
                    checked={false}
                    onChange={() => toggle("showClassicPivots")}
                    className="rounded border-white/20 bg-black text-amber-500 focus:ring-0"
                  />
                )}
              </div>

              <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#0A0E16] p-2.5">
                <label className="font-mono text-xs text-slate-300 cursor-pointer flex-1">
                  Fibonacci Pivots (38.2%, 61.8%, 100%)
                  <input
                    type="checkbox"
                    checked={config.showFibPivots}
                    onChange={() => toggle("showFibPivots")}
                    className="sr-only"
                  />
                </label>
                {config.showFibPivots ? (
                  <button
                    type="button"
                    onClick={(e) => deleteInd("showFibPivots", e)}
                    title="Delete Fibonacci Pivots"
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono text-rose-400 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3 w-3" /> Del
                  </button>
                ) : (
                  <input
                    type="checkbox"
                    checked={false}
                    onChange={() => toggle("showFibPivots")}
                    className="rounded border-white/20 bg-black text-amber-500 focus:ring-0"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Section 5: Momentum Oscillators */}
          <div className="rounded-xl border border-white/[0.08] bg-[#0E131F]/80 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-rose-400">
                Sub-Chart Momentum Oscillators
              </span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#0A0E16] p-2.5">
                <label className="cursor-pointer flex-1">
                  <div className="font-mono text-xs text-slate-300">RSI (14-Period Close)</div>
                  <div className="font-mono text-[10px] text-slate-500">Synced 70/30 sub-pane</div>
                  <input
                    type="checkbox"
                    checked={config.showRsiPane}
                    onChange={() => toggle("showRsiPane")}
                    className="sr-only"
                  />
                </label>
                {config.showRsiPane ? (
                  <button
                    type="button"
                    onClick={(e) => deleteInd("showRsiPane", e)}
                    title="Delete RSI sub-chart pane"
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono text-rose-400 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3 w-3" /> Del
                  </button>
                ) : (
                  <input
                    type="checkbox"
                    checked={false}
                    onChange={() => toggle("showRsiPane")}
                    className="rounded border-white/20 bg-black text-amber-500 focus:ring-0"
                  />
                )}
              </div>

              <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#0A0E16] p-2.5">
                <label className="cursor-pointer flex-1">
                  <div className="font-mono text-xs text-slate-300">Williams %R (14-Period)</div>
                  <div className="font-mono text-[10px] text-slate-500">Synced -20/-80 sub-pane</div>
                  <input
                    type="checkbox"
                    checked={config.showWprPane}
                    onChange={() => toggle("showWprPane")}
                    className="sr-only"
                  />
                </label>
                {config.showWprPane ? (
                  <button
                    type="button"
                    onClick={(e) => deleteInd("showWprPane", e)}
                    title="Delete Williams %R sub-chart pane"
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono text-rose-400 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3 w-3" /> Del
                  </button>
                ) : (
                  <input
                    type="checkbox"
                    checked={false}
                    onChange={() => toggle("showWprPane")}
                    className="rounded border-white/20 bg-black text-amber-500 focus:ring-0"
                  />
                )}
              </div>

              <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#0A0E16] p-2.5">
                <label className="cursor-pointer flex-1">
                  <div className="font-mono text-xs text-slate-300">MACD (12, 26, 9)</div>
                  <div className="font-mono text-[10px] text-slate-500">Signal + Histogram pane</div>
                  <input
                    type="checkbox"
                    checked={Boolean(config.showMacdPane)}
                    onChange={() => toggle("showMacdPane")}
                    className="sr-only"
                  />
                </label>
                {config.showMacdPane ? (
                  <button
                    type="button"
                    onClick={(e) => deleteInd("showMacdPane", e)}
                    title="Delete MACD sub-chart pane"
                    className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono text-rose-400 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3 w-3" /> Del
                  </button>
                ) : (
                  <input
                    type="checkbox"
                    checked={false}
                    onChange={() => toggle("showMacdPane")}
                    className="rounded border-white/20 bg-black text-amber-500 focus:ring-0"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Section 6: ICT Killzones */}
          <div className="rounded-xl border border-white/[0.08] bg-[#0E131F]/80 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-cyan-400">
                ICT Killzones & Session Structure
              </span>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#0A0E16] p-2.5">
              <label className="cursor-pointer flex-1">
                <div className="font-mono text-xs text-slate-300">Highlight Sessions & Killzones</div>
                <div className="font-mono text-[10px] text-slate-500">
                  Maps session liquidity highs/lows and killzone windows
                </div>
                <input
                  type="checkbox"
                  checked={config.showIctKillzones}
                  onChange={() => toggle("showIctKillzones")}
                  className="sr-only"
                />
              </label>
              {config.showIctKillzones ? (
                <button
                  type="button"
                  onClick={(e) => deleteInd("showIctKillzones", e)}
                  title="Delete ICT Killzones from chart"
                  className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono text-rose-400 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3 w-3" /> Del
                </button>
              ) : (
                <input
                  type="checkbox"
                  checked={false}
                  onChange={() => toggle("showIctKillzones")}
                  className="rounded border-white/20 bg-black text-amber-500 focus:ring-0"
                />
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/[0.08] px-6 py-3.5 bg-[#080B12]">
          <div className="flex items-center gap-3">
            <button
              onClick={handleClearAll}
              data-testid="ind-library-clear-all"
              className="flex items-center gap-1.5 font-mono text-xs text-rose-400 hover:text-rose-300 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete All Indicators
            </button>
            <button
              onClick={onResetDefaults}
              className="flex items-center gap-1.5 font-mono text-xs text-slate-400 hover:text-slate-200 transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Defaults
            </button>
          </div>
          <button
            onClick={onClose}
            className="flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2 font-mono text-xs font-semibold text-black transition-all hover:bg-amber-400"
          >
            <Check className="h-4 w-4" /> Apply Changes
          </button>
        </div>
      </div>
    </div>
  );
};
