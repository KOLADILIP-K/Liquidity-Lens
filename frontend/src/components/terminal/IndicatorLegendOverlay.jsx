import React from "react";
import { Eye, EyeOff, Settings, X, Trash2 } from "lucide-react";

export const IndicatorLegendOverlay = ({
  indConfig,
  onDeleteIndicator,
  onToggleIndicator,
  onOpenSettings,
  onClearAllIndicators,
  lastBar,
  data,
}) => {
  if (!indConfig) return null;

  // Active indicator list
  const activeItems = [];

  if (indConfig.showEma9) {
    const val = lastBar?.ema9 || (data?.ema9 && data.ema9[data.ema9.length - 1]?.value);
    activeItems.push({
      key: "showEma9",
      label: "EMA 9",
      color: "#06B6D4",
      value: val != null ? Number(val).toFixed(2) : "--",
    });
  }

  if (indConfig.showEma21) {
    const val = lastBar?.ema21 || (data?.ema21 && data.ema21[data.ema21.length - 1]?.value);
    activeItems.push({
      key: "showEma21",
      label: "EMA 21",
      color: "#F59E0B",
      value: val != null ? Number(val).toFixed(2) : "--",
    });
  }

  if (indConfig.showEma58) {
    const val = lastBar?.ema58 || (data?.ema58 && data.ema58[data.ema58.length - 1]?.value);
    activeItems.push({
      key: "showEma58",
      label: "EMA 58",
      color: "#A855F7",
      value: val != null ? Number(val).toFixed(2) : "--",
    });
  }

  if (indConfig.showBb25) {
    const basis = lastBar?.bb_basis || (data?.bb?.basis && data.bb.basis[data.bb.basis.length - 1]?.value);
    const u25 = lastBar?.bb_u25 || (data?.bb?.u25 && data.bb.u25[data.bb.u25.length - 1]?.value);
    const l25 = lastBar?.bb_l25 || (data?.bb?.l25 && data.bb.l25[data.bb.l25.length - 1]?.value);
    activeItems.push({
      key: "showBb25",
      label: "BB 2.5σ",
      color: "#38BDF8",
      value: basis && u25 && l25 ? `${l25.toFixed(1)}–${u25.toFixed(1)}` : "Active",
    });
  }

  if (indConfig.showBb30) {
    const u30 = lastBar?.bb_u30 || (data?.bb?.u30 && data.bb.u30[data.bb.u30.length - 1]?.value);
    const l30 = lastBar?.bb_l30 || (data?.bb?.l30 && data.bb.l30[data.bb.l30.length - 1]?.value);
    activeItems.push({
      key: "showBb30",
      label: "BB 3.0σ",
      color: "#2563EB",
      value: u30 && l30 ? `${l30.toFixed(1)}–${u30.toFixed(1)}` : "Active",
    });
  }

  if (indConfig.showBrcBars) {
    const brcType = lastBar?.brc || "Active";
    const relRng = lastBar?.rel_rng || lastBar?.relRange;
    activeItems.push({
      key: "showBrcBars",
      label: "BRC Engine",
      color: "#10B981",
      value: relRng ? `${relRng}× ATR` : brcType,
    });
  }

  if (indConfig.showClassicPivots) {
    const P = lastBar?.p_c || data?.pivots?.classic?.P;
    activeItems.push({
      key: "showClassicPivots",
      label: "Floor Pivots",
      color: "#F59E0B",
      value: P != null ? `P ${Number(P).toFixed(1)}` : "Active",
    });
  }

  if (indConfig.showFibPivots) {
    const P = lastBar?.p_f || data?.pivots?.fibonacci?.P;
    activeItems.push({
      key: "showFibPivots",
      label: "Fib Pivots",
      color: "#EAB308",
      value: P != null ? `P ${Number(P).toFixed(1)}` : "Active",
    });
  }

  if (indConfig.showIctKillzones) {
    activeItems.push({
      key: "showIctKillzones",
      label: "ICT Killzones",
      color: "#06B6D4",
      value: "Sessions Active",
    });
  }

  if (indConfig.showRsiPane) {
    const val = lastBar?.rsi || (data?.rsiSeries && data.rsiSeries[data.rsiSeries.length - 1]?.value);
    activeItems.push({
      key: "showRsiPane",
      label: "RSI 14",
      color: "#818CF8",
      value: val != null ? Number(val).toFixed(1) : "--",
    });
  }

  if (indConfig.showWprPane) {
    const val = lastBar?.wpr || (data?.wprSeries && data.wprSeries[data.wprSeries.length - 1]?.value);
    activeItems.push({
      key: "showWprPane",
      label: "Williams %R",
      color: "#38BDF8",
      value: val != null ? Number(val).toFixed(1) : "--",
    });
  }

  if (indConfig.showMacdPane) {
    const mArr = data?.macdData?.macd;
    const val = mArr && mArr.length > 0 ? mArr[mArr.length - 1]?.value : null;
    activeItems.push({
      key: "showMacdPane",
      label: "MACD (12,26,9)",
      color: "#38BDF8",
      value: val != null ? Number(val).toFixed(2) : "--",
    });
  }

  if (indConfig.showVolume && data?.symbol !== "NIFTY 50") {
    activeItems.push({
      key: "showVolume",
      label: "Volume",
      color: "#64748B",
      value: lastBar?.volume ? Number(lastBar.volume).toLocaleString() : "Active",
    });
  }

  if (indConfig.showVwap) {
    const vArr = data?.vwapSeries;
    const val = vArr && vArr.length > 0 ? vArr[vArr.length - 1]?.value : null;
    activeItems.push({
      key: "showVwap",
      label: "VWAP",
      color: "#F472B6",
      value: val != null ? Number(val).toFixed(2) : "--",
    });
  }

  if (indConfig.showSma50) {
    const sArr = data?.sma50;
    const val = sArr && sArr.length > 0 ? sArr[sArr.length - 1]?.value : null;
    activeItems.push({
      key: "showSma50",
      label: "SMA 50",
      color: "#34D399",
      value: val != null ? Number(val).toFixed(2) : "--",
    });
  }

  if (indConfig.showSma200) {
    const sArr = data?.sma200;
    const val = sArr && sArr.length > 0 ? sArr[sArr.length - 1]?.value : null;
    activeItems.push({
      key: "showSma200",
      label: "SMA 200",
      color: "#FB923C",
      value: val != null ? Number(val).toFixed(2) : "--",
    });
  }

  if (activeItems.length === 0) return null;

  return (
    <div
      className="pointer-events-auto flex flex-wrap items-center gap-1.5"
      data-testid="indicator-legend-overlay"
    >
        {activeItems.map((item) => (
          <div
            key={item.key}
            data-testid={`ind-legend-${item.key}`}
            className="group flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#0A0E17]/85 px-2 py-0.5 backdrop-blur-md shadow-sm transition-all hover:border-white/20 hover:bg-[#0D131F]"
          >
            {/* Color Dot */}
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: item.color }}
            />

            {/* Indicator Name */}
            <span
              className="font-mono text-[10px] font-medium tracking-tight text-slate-200 cursor-pointer"
              onClick={onOpenSettings}
              title="Click to open settings"
            >
              {item.label}
            </span>

            {/* Value */}
            {item.value && (
              <span
                className="font-mono text-[9px] font-semibold"
                style={{ color: item.color }}
              >
                {item.value}
              </span>
            )}

            {/* Action Buttons: Delete Indicator */}
            <div className="flex items-center ml-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteIndicator(item.key);
                }}
                data-testid={`delete-ind-${item.key}`}
                title={`Delete ${item.label} from chart`}
                className="flex h-3.5 w-3.5 items-center justify-center rounded text-slate-500 transition-colors hover:bg-rose-500/20 hover:text-rose-400"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </div>
          </div>
        ))}

        {activeItems.length > 2 && onClearAllIndicators && (
          <button
            type="button"
            onClick={onClearAllIndicators}
            data-testid="clear-all-indicators-btn"
            title="Delete all active indicators"
            className="flex items-center gap-1 rounded-md border border-rose-500/20 bg-rose-500/10 px-1.5 py-0.5 font-mono text-[9px] font-medium text-rose-400 transition-all hover:bg-rose-500/20 hover:text-rose-300"
          >
            <Trash2 className="h-2.5 w-2.5" /> Clear All
          </button>
        )}
    </div>
  );
};
