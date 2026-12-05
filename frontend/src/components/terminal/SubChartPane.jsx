import React, { useEffect, useRef, useState } from "react";
import { createChart, ColorType, CrosshairMode, LineStyle } from "lightweight-charts";
import { X, Maximize2, Minimize2 } from "lucide-react";

/**
 * TradingView-grade synchronized sub-chart pane powered by lightweight-charts.
 * Supports: "rsi", "wpr", "macd".
 * Bidirectionally syncs pan, zoom (visibleLogicalRange), and crosshair with the main chart & other sub-panes.
 */
export const SubChartPane = ({
  type = "rsi",
  candles = [],
  data = [],
  macdData = null,
  title = "RSI (14)",
  syncRef,
  showTimeScale = true,
  hoverTime = null,
  onCrosshairMoveGlobal,
  onClose,
}) => {
  const containerRef = useRef(null);
  const chartRef = useRef(null);
  const primarySeriesRef = useRef(null);
  const extraSeriesRef = useRef([]);
  const valueMapRef = useRef(new Map());
  const macdMapRef = useRef(new Map());
  const [expanded, setExpanded] = useState(false);

  const paneId = `sub-${type}`;

  // Initialize lightweight-charts instance
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const isRsi = type === "rsi";
    const isWpr = type === "wpr";
    const isMacd = type === "macd";

    const chart = createChart(el, {
      width: el.clientWidth,
      height: el.clientHeight,
      layout: {
        attributionLogo: false,
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#8A94A6",
        fontFamily: "'IBM Plex Mono', 'JetBrains Mono', monospace",
        fontSize: 10,
      },
      grid: {
        vertLines: { color: "rgba(255,255,255,0.03)" },
        horzLines: { color: "rgba(255,255,255,0.03)" },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: "rgba(245,158,11,0.35)", labelBackgroundColor: "#1B2333" },
        horzLine: { color: "rgba(245,158,11,0.35)", labelBackgroundColor: "#1B2333" },
      },
      rightPriceScale: {
        borderColor: "rgba(255,255,255,0.08)",
        minimumWidth: 82,
        scaleMargins: isMacd ? { top: 0.15, bottom: 0.15 } : { top: 0.1, bottom: 0.1 },
      },
      timeScale: {
        borderColor: "rgba(255,255,255,0.08)",
        visible: showTimeScale,
        timeVisible: true,
        secondsVisible: false,
      },
      handleScroll: true,
      handleScale: true,
    });

    let primary = null;
    extraSeriesRef.current = [];

    if (isRsi || isWpr) {
      primary = chart.addLineSeries({
        color: isRsi ? "#818CF8" : "#38BDF8",
        lineWidth: 1.75,
        priceLineVisible: false,
        lastValueVisible: true,
        autoscaleInfoProvider: () => ({
          priceRange: {
            minValue: isRsi ? 0 : -100,
            maxValue: isRsi ? 100 : 0,
          },
        }),
      });

      // Reference levels (Overbought / Mid / Oversold)
      const ob = isRsi ? 70 : -20;
      const mid = isRsi ? 50 : -50;
      const os = isRsi ? 30 : -80;

      primary.createPriceLine({
        price: ob,
        color: "rgba(244, 63, 94, 0.55)",
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: "OB",
      });
      primary.createPriceLine({
        price: mid,
        color: "rgba(148, 163, 184, 0.25)",
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: false,
      });
      primary.createPriceLine({
        price: os,
        color: "rgba(16, 185, 129, 0.55)",
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: true,
        title: "OS",
      });
    } else if (isMacd) {
      const histSeries = chart.addHistogramSeries({
        priceLineVisible: false,
        lastValueVisible: false,
      });
      const macdSeries = chart.addLineSeries({
        color: "#38BDF8",
        lineWidth: 1.5,
        priceLineVisible: false,
        lastValueVisible: true,
      });
      const sigSeries = chart.addLineSeries({
        color: "#F59E0B",
        lineWidth: 1.3,
        priceLineVisible: false,
        lastValueVisible: true,
      });
      macdSeries.createPriceLine({
        price: 0,
        color: "rgba(148, 163, 184, 0.3)",
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: false,
      });
      primary = macdSeries;
      extraSeriesRef.current = [histSeries, sigSeries];
    }

    chartRef.current = chart;
    primarySeriesRef.current = primary;

    // Register in shared syncRef for bidirectional pan/zoom/crosshair
    if (syncRef?.current) {
      syncRef.current.panes.set(paneId, {
        chart,
        series: primary,
        getValueAtTime: (t) => valueMapRef.current.get(t),
      });
    }

    const handleRangeChange = (range) => {
      if (!range || !syncRef?.current) return;
      if (syncRef.current.isSyncingRange) return;
      syncRef.current.isSyncingRange = true;
      syncRef.current.lastRange = range;
      try {
        syncRef.current.panes.forEach((pane, id) => {
          if (id !== paneId && pane.chart) {
            try {
              pane.chart.timeScale().setVisibleLogicalRange(range);
            } catch (_) {}
          }
        });
        if (syncRef.current.onMainRedraw) {
          syncRef.current.onMainRedraw();
        }
      } finally {
        syncRef.current.isSyncingRange = false;
      }
    };

    const handleCrosshairMove = (param) => {
      if (!syncRef?.current) return;
      if (syncRef.current.isSyncingCrosshair) return;
      syncRef.current.isSyncingCrosshair = true;
      try {
        const t = param?.time ?? null;
        if (onCrosshairMoveGlobal) {
          onCrosshairMoveGlobal(t);
        }
        syncRef.current.panes.forEach((pane, id) => {
          if (id !== paneId && pane.chart && pane.series) {
            try {
              if (t !== null) {
                const v = pane.getValueAtTime?.(t);
                if (v !== undefined && v !== null) {
                  pane.chart.setCrosshairPosition(v, t, pane.series);
                } else {
                  pane.chart.clearCrosshairPosition();
                }
              } else {
                pane.chart.clearCrosshairPosition();
              }
            } catch (_) {}
          }
        });
      } finally {
        syncRef.current.isSyncingCrosshair = false;
      }
    };

    chart.timeScale().subscribeVisibleLogicalRangeChange(handleRangeChange);
    chart.subscribeCrosshairMove(handleCrosshairMove);

    const ro = new ResizeObserver(() => {
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        chart.applyOptions({ width: el.clientWidth, height: el.clientHeight });
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(handleRangeChange);
      chart.unsubscribeCrosshairMove(handleCrosshairMove);
      if (syncRef?.current) {
        syncRef.current.panes.delete(paneId);
      }
      chart.remove();
      chartRef.current = null;
      primarySeriesRef.current = null;
      extraSeriesRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  // Toggle bottom time axis dynamically when multiple panes stack/unstack
  useEffect(() => {
    if (chartRef.current) {
      chartRef.current.applyOptions({
        timeScale: { visible: showTimeScale },
      });
    }
  }, [showTimeScale]);

  // Populate data aligned bar-for-bar with main chart candles (using whitespace where null)
  useEffect(() => {
    const chart = chartRef.current;
    const primary = primarySeriesRef.current;
    if (!chart || !primary || !candles || candles.length === 0) return;

    const valMap = new Map();
    if (type === "macd" && macdData) {
      const mMap = new Map();
      const sMap = new Map();
      const hMap = new Map();
      (macdData.macd || []).forEach((d) => mMap.set(d.time, d.value));
      (macdData.signal || []).forEach((d) => sMap.set(d.time, d.value));
      (macdData.histogram || []).forEach((d) => hMap.set(d.time, d));

      const mArr = [];
      const sArr = [];
      const hArr = [];
      const readouts = new Map();

      candles.forEach((c) => {
        const mv = mMap.get(c.time);
        const sv = sMap.get(c.time);
        const hv = hMap.get(c.time);
        if (mv != null && !isNaN(mv)) {
          mArr.push({ time: c.time, value: mv });
          valMap.set(c.time, mv);
        } else {
          mArr.push({ time: c.time });
        }
        sArr.push(sv != null && !isNaN(sv) ? { time: c.time, value: sv } : { time: c.time });
        hArr.push(hv && hv.value != null && !isNaN(hv.value) ? hv : { time: c.time });
        if (mv != null) {
          readouts.set(c.time, { macd: mv, signal: sv, hist: hv?.value });
        }
      });

      valueMapRef.current = valMap;
      macdMapRef.current = readouts;

      const [histSeries, sigSeries] = extraSeriesRef.current;
      if (histSeries) histSeries.setData(hArr);
      primary.setData(mArr);
      if (sigSeries) sigSeries.setData(sArr);
    } else {
      const rawMap = new Map();
      (data || []).forEach((d) => {
        if (d && d.time != null && d.value != null && !isNaN(d.value)) {
          rawMap.set(d.time, d.value);
        }
      });

      const aligned = candles.map((c) => {
        const v = rawMap.get(c.time);
        if (v !== undefined && v !== null && !isNaN(v)) {
          valMap.set(c.time, v);
          return { time: c.time, value: v };
        }
        return { time: c.time }; // Whitespace point keeps logical index 1:1 with main chart!
      });

      valueMapRef.current = valMap;
      primary.setData(aligned);
    }

    // Immediately match the main chart's current visible range so it opens 100% aligned!
    const mainPane = syncRef?.current?.panes.get("main");
    const targetRange =
      mainPane?.chart?.timeScale()?.getVisibleLogicalRange() || syncRef?.current?.lastRange;
    if (targetRange && syncRef?.current) {
      syncRef.current.isSyncingRange = true;
      try {
        chart.timeScale().setVisibleLogicalRange(targetRange);
      } catch (_) {
      } finally {
        syncRef.current.isSyncingRange = false;
      }
    }
  }, [candles, data, macdData, type, syncRef]);

  // Readout value (hovered bar or latest bar)
  const activeTime = hoverTime ?? (candles.length > 0 ? candles[candles.length - 1]?.time : null);
  const displayVal = activeTime != null ? valueMapRef.current.get(activeTime) : null;
  const macdReadout = type === "macd" && activeTime != null ? macdMapRef.current.get(activeTime) : null;

  const isRsi = type === "rsi";
  const isWpr = type === "wpr";
  const valColor =
    isRsi && displayVal != null
      ? displayVal >= 70
        ? "text-rose-400"
        : displayVal <= 30
        ? "text-emerald-400"
        : "text-indigo-300"
      : isWpr && displayVal != null
      ? displayVal >= -20
        ? "text-rose-400"
        : displayVal <= -80
        ? "text-emerald-400"
        : "text-sky-300"
      : "text-amber-400";

  return (
    <div
      className={`relative border-t border-white/[0.08] bg-[#070A10] transition-all duration-150 ${
        expanded ? "h-56" : "h-36"
      }`}
      data-testid={`subchart-pane-${type}`}
    >
      {/* TradingView-style Pane Legend */}
      <div className="pointer-events-none absolute left-3 top-1.5 z-10 flex items-center gap-2.5 rounded bg-[#070A10]/80 px-2 py-0.5 backdrop-blur-sm">
        <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-slate-300">
          {title}
        </span>
        {type === "macd" && macdReadout ? (
          <div className="flex items-center gap-2 font-tickermono text-[11px]">
            <span className="text-sky-400">MACD {macdReadout.macd?.toFixed(2)}</span>
            {macdReadout.signal != null && (
              <span className="text-amber-400">Sig {macdReadout.signal?.toFixed(2)}</span>
            )}
            {macdReadout.hist != null && (
              <span className={macdReadout.hist >= 0 ? "text-emerald-400" : "text-rose-400"}>
                Hist {macdReadout.hist?.toFixed(2)}
              </span>
            )}
          </div>
        ) : (
          displayVal != null && (
            <span className={`font-tickermono text-[11px] font-bold ${valColor}`}>
              {displayVal.toFixed(2)}
            </span>
          )
        )}
      </div>

      {/* Pane Controls: Expand / Close */}
      <div className="absolute right-[88px] top-1.5 z-10 flex items-center gap-1">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          title={expanded ? "Restore Pane Size" : "Maximize Pane"}
          className="rounded p-1 text-slate-500 transition-colors hover:bg-white/10 hover:text-slate-200"
        >
          {expanded ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
        </button>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            data-testid={`delete-${type}-pane`}
            title={`Remove ${title}`}
            className="rounded p-1 text-slate-500 transition-colors hover:bg-rose-500/15 hover:text-rose-400"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
};
