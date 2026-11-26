import { useEffect, useRef, useState, useCallback } from "react";
import {
  createChart,
  ColorType,
  CrosshairMode,
  LineStyle,
} from "lightweight-charts";
import { IndicatorLegendOverlay } from "./IndicatorLegendOverlay";
import { Settings, Trash2, X, CornerUpLeft, Camera } from "lucide-react";

const TOOL_NAMES = {
  trend: "Trendline",
  hline: "Horizontal Line",
  vline: "Vertical Line",
  ray: "Ray Line",
  rect: "Zone Box",
  pivbox: "Region Pivots",
  fib: "Fib Retracement",
  measure: "Ruler",
};

const SIDE_RGB = { BSL: "245,158,11", SSL: "56,189,248" };

function hexToRgba(hex, alpha = 0.15) {
  if (!hex || !hex.startsWith("#")) return `rgba(245, 158, 11, ${alpha})`;
  let c = hex.substring(1);
  if (c.length === 3) c = c.split("").map((x) => x + x).join("");
  const num = parseInt(c, 16);
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return Math.hypot(px - projX, py - projY);
}

function distToRay(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, ((px - x1) * dx + (py - y1) * dy) / lenSq);
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return Math.hypot(px - projX, py - projY);
}

export const LiquidityChart = ({
  data,
  showBSL = true,
  showSSL = true,
  showSweeps = true,
  selectedZone = null,
  onSelectZone,
  apiRef,
  // Indicators Configuration
  indConfig = {},
  // Drawing Tools
  activeTool = "cross",
  onSelectTool,
  magnetActive = false,
  drawings = [],
  onUpdateDrawings,
  onSelectRegionPivots,
  // New Drawing & Indicator Handlers
  onOpenDrawingSettings,
  onDeleteDrawing,
  onDeleteIndicator,
  onToggleIndicator,
  onOpenIndicatorSettings,
  onClearAllIndicators,
}) => {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const chartRef = useRef(null);
  const candleRef = useRef(null);

  // Indicator series refs
  const indSeriesRef = useRef({});
  const linesRef = useRef([]);

  // Drawing state
  const [currentDrawing, setCurrentDrawing] = useState(null);
  const [selectedDrawingId, setSelectedDrawingId] = useState(null);
  const [quickMenu, setQuickMenu] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const contextMenuRef = useRef(null);
  const [hoveredDrawing, setHoveredDrawing] = useState(null);
  const isDrawingRef = useRef(false);
  const anchorRef = useRef(null);
  const lastTapRef = useRef(null);

  // Keep refs for latest drawings, current drawing, and redraw callback
  const drawingsRef = useRef(drawings);
  drawingsRef.current = drawings;
  const currentDrawingRef = useRef(currentDrawing);
  currentDrawingRef.current = currentDrawing;
  const redrawRef = useRef(null);

  // Refs for callbacks & props
  const stateRef = useRef({ data, showBSL, showSSL, selectedZone, indConfig });
  stateRef.current = { data, showBSL, showSSL, selectedZone, indConfig };
  const selectRef = useRef(onSelectZone);
  selectRef.current = onSelectZone;

  // ==========================================
  // Redraw Canvas (Zones, Drawings, Annotations)
  // ==========================================
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const chart = chartRef.current;
    const cs = candleRef.current;
    if (!canvas || !chart || !cs) return;

    const ctx = canvas.getContext("2d");
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;

    canvas.width = width * window.devicePixelRatio;
    canvas.height = height * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    ctx.clearRect(0, 0, width, height);

    const timeScale = chart.timeScale();
    const { data: d, showBSL: sb, showSSL: ss, selectedZone: selZ, indConfig: ic } = stateRef.current;

    // -------------------------------------------------------------
    // 0. Watermark (e.g. NIFTY 50 · 15m)
    // -------------------------------------------------------------
    if (d?.symbol) {
      ctx.save();
      ctx.font = "bold 34px 'IBM Plex Mono', 'JetBrains Mono', monospace";
      ctx.fillStyle = "rgba(148, 163, 184, 0.08)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${d.symbol} · ${d.timeframe || "15m"}`, width * 0.48, height * 0.46);
      ctx.restore();
    }

    // -------------------------------------------------------------
    // 1. Shaded Liquidity Zones (BSL & SSL)
    // -------------------------------------------------------------
    if (d && d.zones) {
      d.zones.forEach((z) => {
        const isSel = selZ?.id === z.id;
        const visible = z.side === "BSL" ? sb : ss;
        if (!visible && !isSel) return;

        let yTop = cs.priceToCoordinate(z.high);
        let yBottom = cs.priceToCoordinate(z.low);
        let yMid = cs.priceToCoordinate(z.price);

        // If all 3 are null, this zone is completely off-screen
        if (yTop === null && yBottom === null && yMid === null) return;

        // If one is missing, interpolate from the others
        if (yMid === null && yTop !== null && yBottom !== null) yMid = (yTop + yBottom) / 2;
        if (yTop === null && yMid !== null && yBottom !== null) yTop = yMid - Math.abs(yBottom - yMid);
        if (yBottom === null && yMid !== null && yTop !== null) yBottom = yMid + Math.abs(yMid - yTop);
        if (yTop === null && yMid !== null) yTop = yMid - 10;
        if (yBottom === null && yMid !== null) yBottom = yMid + 10;
        if (yMid === null) yMid = (yTop + yBottom) / 2;

        const topY = Math.min(yTop, yBottom);
        const boxH = Math.max(Math.abs(yBottom - yTop), 8);

        // Find start coordinate from firstIdx if available
        let xStart = 0;
        if (z.firstIdx != null) {
          const coord = timeScale.logicalToCoordinate(z.firstIdx);
          if (coord !== null) {
            xStart = Math.max(0, coord);
          }
        }
        let boxW = width - xStart;
        if (boxW < 80) {
          xStart = Math.max(0, width - 140);
          boxW = width - xStart;
        }

        const isBSL = z.side === "BSL";
        const rgb = isBSL ? "245, 158, 11" : "56, 189, 248";
        const baseAlpha = isSel ? 0.32 : z.status === "Swept" ? 0.08 : 0.16;

        ctx.save();

        // Zone Box Fill
        const gradient = ctx.createLinearGradient(xStart, topY, xStart + boxW, topY);
        gradient.addColorStop(0, `rgba(${rgb}, ${baseAlpha * 1.3})`);
        gradient.addColorStop(1, `rgba(${rgb}, ${baseAlpha * 0.7})`);
        ctx.fillStyle = gradient;
        ctx.fillRect(xStart, topY, boxW, boxH);

        // Borders
        ctx.strokeStyle = isSel
          ? `rgba(${rgb}, 0.95)`
          : z.status === "Swept"
          ? `rgba(${rgb}, 0.35)`
          : `rgba(${rgb}, 0.65)`;
        ctx.lineWidth = isSel ? 1.5 : 1;
        if (z.status === "Swept") ctx.setLineDash([4, 4]);

        ctx.strokeRect(xStart, topY, boxW, boxH);

        // Midline (Price Level)
        if (yMid !== null) {
          ctx.beginPath();
          ctx.strokeStyle = isSel ? `rgba(${rgb}, 1.0)` : `rgba(${rgb}, 0.5)`;
          ctx.setLineDash([3, 3]);
          ctx.moveTo(xStart, yMid);
          ctx.lineTo(width, yMid);
          ctx.stroke();
        }

        // Zone Label Badge
        const tagText = `${z.side} ${z.price.toFixed(1)} · ${z.status || "Untouched"}`;
        ctx.font = "bold 9px 'IBM Plex Mono', monospace";
        const textWidth = ctx.measureText(tagText).width;
        const tagX = Math.min(width - textWidth - 20, Math.max(xStart + 10, 20));
        const tagY = topY - 4;

        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        ctx.fillRect(tagX - 4, tagY - 10, textWidth + 8, 13);
        ctx.strokeStyle = `rgba(${rgb}, 0.7)`;
        ctx.lineWidth = 0.8;
        ctx.setLineDash([]);
        ctx.strokeRect(tagX - 4, tagY - 10, textWidth + 8, 13);

        ctx.fillStyle = isBSL ? "#FBBF24" : "#38BDF8";
        ctx.fillText(tagText, tagX, tagY);

        ctx.restore();
      });
    }

    // -------------------------------------------------------------
    // 2. Interactive Drawings Layer
    // -------------------------------------------------------------
    const allDrawings = [...(drawingsRef.current || drawings || [])];
    const activeCurrent = currentDrawingRef.current || currentDrawing;
    if (activeCurrent) allDrawings.push(activeCurrent);

    const logicalRange = timeScale.getVisibleLogicalRange();
    const getXCoord = (logical) => {
      if (logical == null) return null;
      const direct = timeScale.logicalToCoordinate(logical);
      if (direct !== null) return direct;
      if (logicalRange && logicalRange.to !== logicalRange.from) {
        const barW = width / (logicalRange.to - logicalRange.from);
        return (logical - logicalRange.from) * barW;
      }
      return null;
    };

    allDrawings.forEach((d) => {
      const x1 = getXCoord(d.l1);
      const y1 = d.p1 != null ? cs.priceToCoordinate(d.p1) : null;
      const x2 = d.l2 != null ? getXCoord(d.l2) : x1;
      const y2 = d.p2 != null ? cs.priceToCoordinate(d.p2) : y1;

      // Validate required coordinates per tool type:
      if (d.type === "hline") {
        if (y1 === null) return;
      } else if (d.type === "vline") {
        if (x1 === null) return;
      } else {
        if (x1 === null || y1 === null || x2 === null || y2 === null) return;
      }

      const isSelected = selectedDrawingId === d.id;
      const dColor = d.color || "#F59E0B";
      const dWidth = d.lineWidth || 2;

      ctx.save();

      // Configure Line Style
      if (d.lineStyle === "dashed") {
        ctx.setLineDash([6, 4]);
      } else if (d.lineStyle === "dotted") {
        ctx.setLineDash([2, 3]);
      } else if (d.type !== "hline" && d.type !== "vline" && d.type !== "pivbox") {
        ctx.setLineDash([]);
      }

      // Trendline
      if (d.type === "trend") {
        ctx.strokeStyle = dColor;
        ctx.lineWidth = dWidth;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        // Draw small anchor handles at endpoints
        ctx.fillStyle = dColor;
        ctx.beginPath();
        ctx.arc(x1, y1, 2.5, 0, Math.PI * 2);
        ctx.arc(x2, y2, 2.5, 0, Math.PI * 2);
        ctx.fill();

        const dP = (d.p2 - d.p1).toFixed(1);
        const dPct = (((d.p2 - d.p1) / (d.p1 || 1)) * 100).toFixed(2);
        ctx.fillStyle = dColor;
        ctx.font = "10px 'IBM Plex Mono', monospace";
        const txt = d.label ? `${d.label} | ${dP >= 0 ? "+" : ""}${dP} (${dPct}%)` : `${dP >= 0 ? "+" : ""}${dP} (${dPct}%)`;
        ctx.fillText(txt, (x1 + x2) / 2, (y1 + y2) / 2 - 8);
      }

      // Horizontal Line
      else if (d.type === "hline") {
        ctx.strokeStyle = dColor;
        ctx.lineWidth = dWidth;
        if (!d.lineStyle || d.lineStyle === "dashed") ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.moveTo(0, y1);
        ctx.lineTo(width, y1);
        ctx.stroke();

        ctx.fillStyle = dColor;
        ctx.font = "10px 'IBM Plex Mono', monospace";
        const txt = d.label ? `${d.label}: ${d.p1.toFixed(2)}` : `H-Line: ${d.p1.toFixed(2)}`;
        ctx.fillText(txt, 12, y1 - 4);
      }

      // Vertical Line
      else if (d.type === "vline") {
        ctx.strokeStyle = dColor;
        ctx.lineWidth = dWidth;
        if (!d.lineStyle || d.lineStyle === "dashed") ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.moveTo(x1, 0);
        ctx.lineTo(x1, height);
        ctx.stroke();

        ctx.fillStyle = dColor;
        ctx.font = "10px 'IBM Plex Mono', monospace";
        ctx.fillText(d.label || `Marker`, x1 + 5, 24);
      }

      // Ray Line
      else if (d.type === "ray") {
        ctx.strokeStyle = dColor;
        ctx.lineWidth = dWidth;
        const dx = x2 - x1;
        const dy = y2 - y1;
        const dist = Math.hypot(dx, dy);

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        if (dist > 1) {
          const extendLength = Math.max(width, height) * 3;
          const endX = x1 + (dx / dist) * extendLength;
          const endY = y1 + (dy / dist) * extendLength;
          ctx.lineTo(endX, endY);
        } else {
          ctx.lineTo(x2, y2);
        }
        ctx.stroke();

        // Direction anchor marker at point 2
        if (dist > 8) {
          ctx.fillStyle = dColor;
          ctx.beginPath();
          ctx.arc(x2, y2, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        if (d.label) {
          ctx.fillStyle = dColor;
          ctx.font = "10px 'IBM Plex Mono', monospace";
          ctx.fillText(d.label, x1 + 8, y1 - 6);
        }
      }

      // Zone Box / Rectangle
      else if (d.type === "rect" && x2 !== null && y2 !== null) {
        const left = Math.min(x1, x2);
        const top = Math.min(y1, y2);
        const w = Math.abs(x2 - x1);
        const h = Math.abs(y2 - y1);
        const fillAlpha = d.opacity != null ? d.opacity : 0.14;

        ctx.fillStyle = hexToRgba(dColor, fillAlpha);
        ctx.strokeStyle = dColor;
        ctx.lineWidth = dWidth;
        ctx.fillRect(left, top, w, h);
        ctx.strokeRect(left, top, w, h);

        ctx.fillStyle = dColor;
        ctx.font = "10px 'IBM Plex Mono', monospace";
        const txt = d.label ? `${d.label} (${Math.abs(d.p2 - d.p1).toFixed(1)} pts)` : `Zone: ${Math.abs(d.p2 - d.p1).toFixed(1)} pts`;
        ctx.fillText(txt, left + 6, top + 14);
      }

      // Region Pivots Box
      else if (d.type === "pivbox" && x2 !== null && y2 !== null) {
        const left = Math.min(x1, x2);
        const top = Math.min(y1, y2);
        const w = Math.abs(x2 - x1);
        const h = Math.abs(y2 - y1);
        const fillAlpha = d.opacity != null ? d.opacity : 0.15;

        ctx.fillStyle = hexToRgba(dColor, fillAlpha);
        ctx.strokeStyle = dColor;
        ctx.lineWidth = dWidth;
        if (!d.lineStyle || d.lineStyle === "dashed") ctx.setLineDash([5, 3]);
        ctx.fillRect(left, top, w, h);
        ctx.strokeRect(left, top, w, h);

        ctx.fillStyle = dColor;
        ctx.font = "10px 'IBM Plex Mono', monospace";
        const txt = d.label ? `${d.label} | ${(Math.max(d.p1, d.p2) - Math.min(d.p1, d.p2)).toFixed(1)} pts` : `⊞ Region Pivots: ${(Math.max(d.p1, d.p2) - Math.min(d.p1, d.p2)).toFixed(1)} pts`;
        ctx.fillText(txt, left + 6, top - 6);
      }

      // Fibonacci Retracement
      else if (d.type === "fib" && x2 !== null && y2 !== null) {
        const lowP = Math.min(d.p1, d.p2);
        const highP = Math.max(d.p1, d.p2);
        const rangeP = highP - lowP;
        const leftX = Math.min(x1, x2);
        const rightX = Math.max(x1, x2, width);

        const ratios = [
          { r: 0.0, col: "#94A3B8" },
          { r: 0.236, col: "#67E8F9" },
          { r: 0.382, col: "#38BDF8" },
          { r: 0.5, col: "#EAB308" },
          { r: 0.618, col: "#F59E0B" },
          { r: 0.786, col: "#FB7185" },
          { r: 1.0, col: "#F43F5E" },
        ];

        ratios.forEach(({ r, col }) => {
          const levelPrice = d.p1 < d.p2 ? lowP + r * rangeP : highP - r * rangeP;
          const yLvl = cs.priceToCoordinate(levelPrice);
          if (yLvl !== null) {
            ctx.strokeStyle = d.color || col;
            ctx.lineWidth = r === 0.5 || r === 0.618 ? Math.max(dWidth, 1.5) : Math.max(dWidth - 0.5, 1);
            ctx.setLineDash(r === 0 || r === 1 ? [] : [4, 4]);
            ctx.beginPath();
            ctx.moveTo(leftX, yLvl);
            ctx.lineTo(rightX, yLvl);
            ctx.stroke();

            ctx.fillStyle = d.color || col;
            ctx.font = "10px 'IBM Plex Mono', monospace";
            ctx.fillText(`${(r * 100).toFixed(1)}% (${levelPrice.toFixed(1)})`, leftX + 6, yLvl - 3);
          }
        });
      }

      // Measurement Ruler
      else if (d.type === "measure" && x2 !== null && y2 !== null) {
        const left = Math.min(x1, x2);
        const top = Math.min(y1, y2);
        const w = Math.abs(x2 - x1);
        const h = Math.abs(y2 - y1);
        const dP = d.p2 - d.p1;
        const dPct = ((dP / d.p1) * 100).toFixed(2);

        ctx.fillStyle = dP >= 0 ? "rgba(16, 185, 129, 0.15)" : "rgba(244, 63, 94, 0.15)";
        ctx.strokeStyle = dP >= 0 ? "#10B981" : "#F43F5E";
        ctx.lineWidth = dWidth;
        ctx.fillRect(left, top, w, h);
        ctx.strokeRect(left, top, w, h);

        ctx.fillStyle = "#FFFFFF";
        ctx.font = "11px 'IBM Plex Mono', monospace";
        ctx.fillText(`Δ ${dP > 0 ? "+" : ""}${dP.toFixed(1)} pts (${dPct}%)`, left + 6, (y1 + y2) / 2);
      }

      // Selection Handles
      if (isSelected) {
        ctx.fillStyle = "#FFFFFF";
        ctx.strokeStyle = "#000000";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x1, y1, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (x2 !== null && y2 !== null) {
          ctx.beginPath();
          ctx.arc(x2, y2, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      ctx.restore();
    });

    // -------------------------------------------------------------
    // 3. ICT Killzones & Session Structure (Shaded Boxes, Projections, Sweeps)
    // -------------------------------------------------------------
    if (ic?.showIctKillzones && d?.candles && d.candles.length > 0) {
      const isNifty = d.symbol === "NIFTY 50" || (d.candles[0]?.rawTime && d.candles[0].rawTime.includes("09:15"));
      const visibleRange = timeScale.getVisibleLogicalRange();
      const minVisIdx = visibleRange ? Math.max(0, Math.floor(visibleRange.from) - 25) : 0;
      const maxVisIdx = visibleRange ? Math.min(d.candles.length - 1, Math.ceil(visibleRange.to) + 25) : d.candles.length - 1;

      // Group candles by day
      const daysMap = new Map();
      for (let idx = 0; idx < d.candles.length; idx++) {
        const c = d.candles[idx];
        let dateStr = "";
        let hours = 0;
        let mins = 0;

        if (c.rawTime && typeof c.rawTime === "string") {
          const parts = c.rawTime.split(" ");
          dateStr = parts[0];
          const tParts = (parts[1] || "00:00").split(":");
          hours = parseInt(tParts[0], 10) || 0;
          mins = parseInt(tParts[1], 10) || 0;
        } else if (typeof c.time === "string") {
          if (c.time.includes(" ")) {
            const parts = c.time.split(" ");
            dateStr = parts[0];
            const tParts = (parts[1] || "00:00").split(":");
            hours = parseInt(tParts[0], 10) || 0;
            mins = parseInt(tParts[1], 10) || 0;
          } else {
            dateStr = c.time;
          }
        } else if (typeof c.time === "number") {
          const dt = new Date(c.time * 1000);
          if (isNifty) {
            hours = dt.getHours();
            mins = dt.getMinutes();
            dateStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
          } else {
            hours = dt.getUTCHours();
            mins = dt.getUTCMinutes();
            dateStr = dt.toISOString().slice(0, 10);
          }
        }

        const totalMins = hours * 60 + mins;
        if (!daysMap.has(dateStr)) {
          daysMap.set(dateStr, []);
        }
        daysMap.get(dateStr).push({ candle: c, idx, hours, mins, totalMins });
      }

      // Session Definitions
      const sessionsConfig = isNifty
        ? [
            {
              id: "nse_open",
              title: "NSE Open KZ (09:15–10:30)",
              startMins: 555, // 09:15
              endMins: 630,   // 10:30
              color: "#06B6D4",
              fillColor: "rgba(6, 182, 212, 0.15)",
              borderColor: "#06B6D4",
            },
            {
              id: "midday",
              title: "Midday Range (11:30–13:00)",
              startMins: 690, // 11:30
              endMins: 780,   // 13:00
              color: "#F59E0B",
              fillColor: "rgba(245, 158, 11, 0.14)",
              borderColor: "#F59E0B",
            },
            {
              id: "london_overlap",
              title: "London Overlap (13:00–15:30)",
              startMins: 780, // 13:00
              endMins: 930,   // 15:30
              color: "#A855F7",
              fillColor: "rgba(168, 85, 247, 0.15)",
              borderColor: "#A855F7",
            },
          ]
        : [
            {
              id: "asia",
              title: "Asia KZ (00:00–08:00 UTC)",
              startMins: 0,
              endMins: 480,
              color: "#3B82F6",
              fillColor: "rgba(59, 130, 246, 0.14)",
              borderColor: "#3B82F6",
            },
            {
              id: "london",
              title: "London KZ (07:00–10:00 UTC)",
              startMins: 420,
              endMins: 600,
              color: "#A855F7",
              fillColor: "rgba(168, 85, 247, 0.14)",
              borderColor: "#A855F7",
            },
            {
              id: "nyam",
              title: "NYAM KZ (13:30–15:00 UTC)",
              startMins: 810,
              endMins: 900,
              color: "#06B6D4",
              fillColor: "rgba(6, 182, 212, 0.14)",
              borderColor: "#06B6D4",
            },
            {
              id: "nypm",
              title: "NYPM KZ (17:30–20:00 UTC)",
              startMins: 1050,
              endMins: 1200,
              color: "#EC4899",
              fillColor: "rgba(236, 72, 153, 0.14)",
              borderColor: "#EC4899",
            },
          ];

      const dayKeys = Array.from(daysMap.keys());
      let prevDayCandles = null;

      for (let dIdx = 0; dIdx < dayKeys.length; dIdx++) {
        const dt = dayKeys[dIdx];
        const dayCandles = daysMap.get(dt);
        if (!dayCandles || dayCandles.length === 0) continue;

        const dayFirstIdx = dayCandles[0].idx;
        const dayLastIdx = dayCandles[dayCandles.length - 1].idx;

        // Skip day if completely out of visible logical range
        if (dayLastIdx < minVisIdx || dayFirstIdx > maxVisIdx) {
          prevDayCandles = dayCandles;
          continue;
        }

        // Draw Vertical Day Separator Line between sessions
        const coordDayStart = timeScale.logicalToCoordinate(dayFirstIdx);
        if (coordDayStart !== null && coordDayStart > 0 && coordDayStart < width && dIdx > 0) {
          ctx.save();
          ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(coordDayStart - 6, 0);
          ctx.lineTo(coordDayStart - 6, height);
          ctx.stroke();
          ctx.restore();
        }

        // Previous Day High / Low / Midpoint
        let prevPdh = null;
        let prevPdl = null;
        let prevPdm = null;
        if (prevDayCandles && prevDayCandles.length > 0) {
          prevPdh = Math.max(...prevDayCandles.map((x) => x.candle.high));
          prevPdl = Math.min(...prevDayCandles.map((x) => x.candle.low));
          prevPdm = (prevPdh + prevPdl) / 2;
        }

        sessionsConfig.forEach((sess) => {
          const sessItems = dayCandles.filter(
            (x) => x.totalMins >= sess.startMins && x.totalMins <= sess.endMins
          );
          if (sessItems.length === 0) return;

          const firstIdx = sessItems[0].idx;
          const lastIdx = sessItems[sessItems.length - 1].idx;

          const sessHigh = Math.max(...sessItems.map((x) => x.candle.high));
          const sessLow = Math.min(...sessItems.map((x) => x.candle.low));

          const cX1 = timeScale.logicalToCoordinate(firstIdx);
          const cX2 = timeScale.logicalToCoordinate(lastIdx);
          if (cX1 === null && cX2 === null) return;

          const nextCoord = timeScale.logicalToCoordinate(firstIdx + 1);
          const barW = Math.max(8, nextCoord !== null ? Math.abs(nextCoord - cX1) : 14);

          const x1 = cX1 !== null ? cX1 - barW * 0.45 : (cX2 - (lastIdx - firstIdx + 0.5) * barW);
          const x2 = cX2 !== null ? cX2 + barW * 0.45 : (cX1 + (lastIdx - firstIdx + 0.5) * barW);

          // If the box is completely off-screen horizontally, don't draw it
          if (x2 < -20 || x1 > width + 20) return;

          // Price coordinates (clamp if outside viewport)
          let yTop = cs.priceToCoordinate(sessHigh);
          let yBottom = cs.priceToCoordinate(sessLow);

          if (yTop === null && yBottom === null) return;
          if (yTop === null && yBottom !== null) yTop = -15;
          if (yBottom === null && yTop !== null) yBottom = height + 15;

          const boxLeft = Math.max(0, Math.min(x1, x2));
          const boxRight = Math.min(width, Math.max(x1, x2));
          const boxW = Math.max(boxRight - boxLeft, 8);
          const top = Math.min(yTop, yBottom);
          const boxH = Math.max(Math.abs(yBottom - yTop), 6);

          if (boxW < 6) return;

          ctx.save();

          // 1. Fill Shaded Session Box
          ctx.fillStyle = sess.fillColor;
          ctx.fillRect(boxLeft, top, boxW, boxH);

          // 2. Dashed Border
          ctx.strokeStyle = sess.borderColor;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 4]);
          ctx.strokeRect(boxLeft, top, boxW, boxH);

          // 3. Header Label at Top Left inside Box (only if left edge of box is on-screen)
          if (x1 >= 0 && x1 < width - 70) {
            ctx.fillStyle = sess.color;
            ctx.font = "bold 9.5px 'IBM Plex Mono', monospace";
            ctx.textAlign = "left";
            ctx.textBaseline = "top";
            ctx.fillText(sess.title, x1 + 5, top + 4);
          }

          // 4. Horizontal Projection Lines to the Right (scoped strictly to this day's session)
          const isLatestDay = dIdx === dayKeys.length - 1;
          const dayEndCoord = timeScale.logicalToCoordinate(dayLastIdx + 0.5);
          const lineEndX = isLatestDay
            ? width
            : dayEndCoord !== null
            ? Math.min(width, Math.max(x2, dayEndCoord))
            : x2 + boxW + 40;

          if (x2 < width && lineEndX > x2) {
            const isNearPdh = prevPdh && Math.abs(sessHigh - prevPdh) / sessHigh < 0.003;
            const isNearPdl = prevPdl && Math.abs(sessLow - prevPdl) / sessLow < 0.003;

            // KZ High Line
            ctx.beginPath();
            ctx.strokeStyle = isNearPdh ? "#F43F5E" : sess.borderColor;
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 3]);
            ctx.moveTo(x2, yTop);
            ctx.lineTo(lineEndX, yTop);
            ctx.stroke();

            // High Label
            if (x2 < width - 40) {
              const hiLabel = `${isNearPdh ? `PDH ${prevPdh.toFixed(1)}  ` : ""}KZ High ${sessHigh.toFixed(1)}`;
              ctx.fillStyle = isNearPdh ? "#F43F5E" : sess.color;
              ctx.font = "bold 9px 'IBM Plex Mono', monospace";
              ctx.textAlign = "left";
              ctx.textBaseline = "bottom";
              ctx.fillText(hiLabel, x2 + 5, yTop - 3);
            }

            // KZ Low Line
            ctx.beginPath();
            ctx.strokeStyle = sess.borderColor;
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 3]);
            ctx.moveTo(x2, yBottom);
            ctx.lineTo(lineEndX, yBottom);
            ctx.stroke();

            // Low Label
            if (x2 < width - 40) {
              const loLabel = `${isNearPdl ? `PDL ${prevPdl.toFixed(1)}  ` : ""}KZ Low ${sessLow.toFixed(1)}`;
              ctx.fillStyle = sess.color;
              ctx.font = "bold 9px 'IBM Plex Mono', monospace";
              ctx.textAlign = "left";
              ctx.textBaseline = "top";
              ctx.fillText(loLabel, x2 + 5, yBottom + 3);
            }

            // PDM (Previous Day Midpoint) Line if NSE Open session
            if (sess.id === "nse_open" && prevPdm) {
              const yPdm = cs.priceToCoordinate(prevPdm);
              if (yPdm !== null) {
                ctx.beginPath();
                ctx.strokeStyle = "rgba(168, 85, 247, 0.6)";
                ctx.lineWidth = 1;
                ctx.setLineDash([3, 3]);
                ctx.moveTo(x2, yPdm);
                ctx.lineTo(lineEndX, yPdm);
                ctx.stroke();

                if (x2 < width - 40) {
                  ctx.fillStyle = "#C084FC";
                  ctx.font = "bold 9px 'IBM Plex Mono', monospace";
                  ctx.textAlign = "left";
                  ctx.textBaseline = "top";
                  ctx.fillText(`PDM ${prevPdm.toFixed(1)}`, x2 + 5, yPdm + 3);
                }
              }
            }
          }

          // 5. Sweeps Detection (Bearish Sweep / Bullish Sweep)
          let highSwept = false;
          let lowSwept = false;
          for (let sIdx = lastIdx + 1; sIdx <= dayLastIdx; sIdx++) {
            const barItem = d.candles[sIdx];
            if (!barItem) continue;

            const isNearPdh = prevPdh && Math.abs(sessHigh - prevPdh) / sessHigh < 0.003;
            const testHigh = Math.max(sessHigh, isNearPdh ? prevPdh : sessHigh);
            if (!highSwept && barItem.high > testHigh && barItem.close < testHigh) {
              highSwept = true;
              const barX = timeScale.logicalToCoordinate(sIdx);
              let barY = cs.priceToCoordinate(barItem.high);
              if (barX !== null && barX > 0 && barX < width) {
                if (barY === null) barY = 20;
                ctx.font = "bold 9.5px 'IBM Plex Mono', monospace";
                ctx.fillStyle = "#FF0055"; // Vivid Pink / Crimson Bearish Sweep
                ctx.textAlign = "center";
                ctx.textBaseline = "bottom";
                ctx.fillText("▼ Bearish Sweep", barX, Math.max(16, barY - 5));
              }
            }

            const isNearPdl = prevPdl && Math.abs(sessLow - prevPdl) / sessLow < 0.003;
            const testLow = Math.min(sessLow, isNearPdl ? prevPdl : sessLow);
            if (!lowSwept && barItem.low < testLow && barItem.close > testLow) {
              lowSwept = true;
              const barX = timeScale.logicalToCoordinate(sIdx);
              let barY = cs.priceToCoordinate(barItem.low);
              if (barX !== null && barX > 0 && barX < width) {
                if (barY === null) barY = height - 20;
                ctx.font = "bold 9.5px 'IBM Plex Mono', monospace";
                ctx.fillStyle = "#00FF66"; // Vivid Emerald Green Bullish Sweep
                ctx.textAlign = "center";
                ctx.textBaseline = "top";
                ctx.fillText("▲ Bullish Sweep", barX, Math.min(height - 16, barY + 7));
              }
            }
          }

          ctx.restore();
        });

        prevDayCandles = dayCandles;
      }
    }
  }, [drawings, currentDrawing, selectedDrawingId]);
  redrawRef.current = redrawCanvas;

  // ==========================================
  // Initialize Lightweight Chart Instance
  // ==========================================
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      width: el.clientWidth,
      height: el.clientHeight,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#8A94A6",
        fontFamily: "'IBM Plex Mono', 'JetBrains Mono', monospace",
        fontSize: 11,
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
        scaleMargins: { top: 0.1, bottom: 0.15 },
      },
      timeScale: {
        borderColor: "rgba(255,255,255,0.08)",
        timeVisible: true,
        secondsVisible: false,
      },
    });

    const cs = chart.addCandlestickSeries({
      upColor: "#10B981",
      downColor: "#F43F5E",
      wickUpColor: "rgba(16,185,129,0.7)",
      wickDownColor: "rgba(244,63,94,0.7)",
      borderVisible: false,
    });

    chartRef.current = chart;
    candleRef.current = cs;

    if (apiRef) {
      apiRef.current = {
        reset: () => {
          chart.timeScale().resetTimeScale();
          chart.timeScale().fitContent();
          setTimeout(() => redrawRef.current?.(), 50);
        },
        zoomIn: () => {
          const rng = chart.timeScale().getVisibleLogicalRange();
          if (rng) {
            const span = (rng.to - rng.from) * 0.2;
            chart.timeScale().setVisibleLogicalRange({ from: rng.from + span, to: rng.to - span });
          }
        },
        zoomOut: () => {
          const rng = chart.timeScale().getVisibleLogicalRange();
          if (rng) {
            const span = (rng.to - rng.from) * 0.25;
            chart.timeScale().setVisibleLogicalRange({ from: rng.from - span, to: rng.to + span });
          }
        },
        takeSnapshot: async (symbolName = "CHART") => {
          if (!chart || !canvasRef.current) return null;
          try {
            const chartCanvas = chart.takeScreenshot();
            const exportCanvas = document.createElement("canvas");
            exportCanvas.width = chartCanvas.width;
            exportCanvas.height = chartCanvas.height;
            const ctx = exportCanvas.getContext("2d");
            ctx.drawImage(chartCanvas, 0, 0);
            ctx.drawImage(canvasRef.current, 0, 0, exportCanvas.width, exportCanvas.height);

            let copied = false;
            if (navigator.clipboard && window.ClipboardItem) {
              try {
                const blob = await new Promise((res) => exportCanvas.toBlob(res, "image/png"));
                if (blob) {
                  await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
                  copied = true;
                }
              } catch (_) {}
            }

            const cleanName = String(symbolName).replace(/[^a-zA-Z0-9]/g, "_");
            const link = document.createElement("a");
            link.download = `${cleanName}_chart_${Date.now()}.png`;
            link.href = exportCanvas.toDataURL("image/png");
            link.click();

            return { copied, success: true };
          } catch (err) {
            console.error("Failed to take chart snapshot:", err);
            return { success: false, error: err };
          }
        },
      };
    }

    // Subscribe to pan / zoom for seamless synchronized drawing
    chart.timeScale().subscribeVisibleLogicalRangeChange(() => {
      redrawRef.current?.();
    });

    const ro = new ResizeObserver(() => {
      chart.applyOptions({ width: el.clientWidth, height: el.clientHeight });
      redrawRef.current?.();
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
      candleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ==========================================
  // Sync Candlesticks, BRC highlights, Zones & Indicators
  // ==========================================
  useEffect(() => {
    const chart = chartRef.current;
    const cs = candleRef.current;
    if (!chart || !cs || !data || !data.candles) return;

    try {
      // 1. Candlestick formatting with HIGH-CONTRAST BRC highlights
      const formattedCandles = data.candles.map((c) => {
        const item = {
          time: c.time,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        };

        if (indConfig.showBrcBars) {
          const isBrc = c.brc && c.brc.includes("BRC");
          if (isBrc) {
            if (c.brc.includes("Bullish")) {
              item.color = "#00FF66";      // Electric Neon Emerald
              item.wickColor = "#00FF66";
            } else if (c.brc.includes("Bearish")) {
              item.color = "#FF0055";      // Electric Neon Hot Pink/Crimson
              item.wickColor = "#FF0055";
            } else {
              item.color = "#FFD700";      // Electric Gold
              item.wickColor = "#FFD700";
            }
          } else {
            // Muted normal candles so BRC pops out
            const isUp = c.close >= c.open;
            item.color = isUp ? "rgba(16,185,129,0.4)" : "rgba(244,63,94,0.4)";
            item.wickColor = isUp ? "rgba(16,185,129,0.3)" : "rgba(244,63,94,0.3)";
          }
        }
        return item;
      });

      cs.setData(formattedCandles);

      // 2. Markers for Sweeps and BRC Volatility Expansion
      const markers = [];
      if (showSweeps && data.sweeps) {
        data.sweeps.forEach((s) => {
          markers.push({
            time: s.time,
            position: s.side === "BSL" ? "aboveBar" : "belowBar",
            color: "#F59E0B",
            shape: s.side === "BSL" ? "arrowDown" : "arrowUp",
            text: "SWP",
          });
        });
      }

      // Add prominent BRC tags if enabled
      if (indConfig.showBrcLabels) {
        data.candles.forEach((c) => {
          if (c.brc && c.brc.includes("BRC")) {
            const isBull = c.brc.includes("Bullish");
            markers.push({
              time: c.time,
              position: isBull ? "belowBar" : "aboveBar",
              color: isBull ? "#00FF66" : "#FF0055",
              shape: isBull ? "arrowUp" : "arrowDown",
              text: `⚡ BRC ${c.relRange ? c.relRange.toFixed(1) + "x" : ""}`,
            });
          }
        });
      } else if (indConfig.showBrcBars) {
        data.candles.forEach((c) => {
          if (c.brc && c.brc.includes("BRC") && (c.relRange >= 2.0 || c.relRange == null)) {
            const isBull = c.brc.includes("Bullish");
            markers.push({
              time: c.time,
              position: isBull ? "belowBar" : "aboveBar",
              color: isBull ? "#00FF66" : "#FF0055",
              shape: "circle",
              text: "⚡",
            });
          }
        });
      }
      cs.setMarkers(markers);

      // 3. Clear & re-add indicators
      Object.values(indSeriesRef.current).forEach((s) => chart.removeSeries(s));
      indSeriesRef.current = {};

      const addLine = (key, lineData, color, lineWidth = 1, lineStyle = LineStyle.Solid) => {
        if (!lineData || lineData.length === 0) return;
        const valid = lineData.filter((d) => d && d.value !== null && !isNaN(d.value));
        if (valid.length === 0) return;
        const s = chart.addLineSeries({
          color,
          lineWidth,
          lineStyle,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        });
        s.setData(valid);
        indSeriesRef.current[key] = s;
      };

      // EMA 9, 21, 58
      if (indConfig.showEma9 && data.ema9) addLine("ema9", data.ema9, "#06B6D4", 1.5);
      if (indConfig.showEma21 && data.ema21) addLine("ema21", data.ema21, "#F59E0B", 1.5);
      if (indConfig.showEma58 && data.ema58) addLine("ema58", data.ema58, "#A855F7", 1.5);

      // Bollinger Bands 2.5σ
      if (indConfig.showBb25 && data.bb) {
        addLine("bb_basis", data.bb.basis, "rgba(148,163,184,0.6)", 1, LineStyle.Dashed);
        addLine("bb_u25", data.bb.u25, "rgba(56,189,248,0.75)", 1);
        addLine("bb_l25", data.bb.l25, "rgba(56,189,248,0.75)", 1);
      }
      // Bollinger Bands 3.0σ
      if (indConfig.showBb30 && data.bb) {
        addLine("bb_u30", data.bb.u30, "rgba(37,99,235,0.7)", 1, LineStyle.Dotted);
        addLine("bb_l30", data.bb.l30, "rgba(37,99,235,0.7)", 1, LineStyle.Dotted);
      }

      // 4. Classic & Fibonacci Pivots Price Lines
      linesRef.current.forEach((l) => cs.removePriceLine(l));
      linesRef.current = [];

      if (indConfig.showClassicPivots && data.pivots?.classic) {
        const { P, R1, S1, R2, S2, R3, S3 } = data.pivots.classic;
        if (P) linesRef.current.push(cs.createPriceLine({ price: P, color: "#EAB308", title: "P (Classic)" }));
        if (R1) linesRef.current.push(cs.createPriceLine({ price: R1, color: "#FDA4AF", title: "R1" }));
        if (S1) linesRef.current.push(cs.createPriceLine({ price: S1, color: "#67E8F9", title: "S1" }));
        if (R2) linesRef.current.push(cs.createPriceLine({ price: R2, color: "#FB7185", title: "R2" }));
        if (S2) linesRef.current.push(cs.createPriceLine({ price: S2, color: "#38BDF8", title: "S2" }));
        if (R3) linesRef.current.push(cs.createPriceLine({ price: R3, color: "#F43F5E", title: "R3" }));
        if (S3) linesRef.current.push(cs.createPriceLine({ price: S3, color: "#06B6D4", title: "S3" }));
      }
      if (indConfig.showFibPivots && data.pivots?.fibonacci) {
        const { P, R1, S1, R2, S2 } = data.pivots.fibonacci;
        if (P) linesRef.current.push(cs.createPriceLine({ price: P, color: "#EAB308", title: "P (Fib)" }));
        if (R1) linesRef.current.push(cs.createPriceLine({ price: R1, color: "#FDA4AF", title: "Fib 38.2%" }));
        if (S1) linesRef.current.push(cs.createPriceLine({ price: S1, color: "#67E8F9", title: "Fib 38.2%" }));
        if (R2) linesRef.current.push(cs.createPriceLine({ price: R2, color: "#FB7185", title: "Fib 61.8%" }));
        if (S2) linesRef.current.push(cs.createPriceLine({ price: S2, color: "#38BDF8", title: "Fib 61.8%" }));
      }

      // Liquidity price lines on right price scale
      if (data.zones) {
        data.zones.forEach((z) => {
          const flagged = z.side === "BSL" ? showBSL : showSSL;
          if (!flagged) return;
          const isSel = selectedZone?.id === z.id;
          const rgb = SIDE_RGB[z.side];
          linesRef.current.push(
            cs.createPriceLine({
              price: z.price,
              color: `rgba(${rgb}, ${isSel ? 0.95 : 0.5})`,
              lineWidth: isSel ? 2 : 1,
              lineStyle: z.status === "Swept" ? LineStyle.Dashed : LineStyle.Solid,
              axisLabelVisible: true,
              title: `${z.side} ${z.status === "Building" ? "⚡" : ""}`,
            })
          );
        });
      }

      // 5. Last Price line
      if (data.lastPrice) {
        linesRef.current.push(
          cs.createPriceLine({
            price: data.lastPrice,
            color: "rgba(245,158,11,0.9)",
            lineWidth: 1,
            lineStyle: LineStyle.Dashed,
            axisLabelVisible: true,
            title: "LAST",
          })
        );
      }

      if (data.candles && data.candles.length >= 958 && data.symbol === "NIFTY 50") {
        chart.timeScale().setVisibleLogicalRange({ from: 932, to: 958 });
      } else if (data.candles && data.candles.length > 30) {
        const total = data.candles.length;
        chart.timeScale().setVisibleLogicalRange({ from: total - 35, to: total + 3 });
      } else {
        chart.timeScale().fitContent();
      }
      setTimeout(redrawCanvas, 50);
    } catch (err) {
      console.error("LiquidityChart update error:", err);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, showBSL, showSSL, showSweeps, selectedZone, indConfig]);

  // Redraw canvas whenever drawings prop changes (e.g. deletion, clear, updates)
  useEffect(() => {
    if (selectedDrawingId && !drawings.some((d) => d.id === selectedDrawingId)) {
      setSelectedDrawingId(null);
      setQuickMenu(null);
    }
    redrawRef.current?.();
  }, [drawings, selectedDrawingId]);

  // When activeTool changes, cancel any pending drawing anchor
  const prevToolRef = useRef(activeTool);
  useEffect(() => {
    if (prevToolRef.current !== activeTool) {
      prevToolRef.current = activeTool;
      anchorRef.current = null;
      isDrawingRef.current = false;
      setCurrentDrawing(null);
      currentDrawingRef.current = null;
      redrawRef.current?.();
    }
  }, [activeTool]);

  // ==========================================
  // Mouse & Touch Handlers (Drawings & Settings)
  // ==========================================
  const snapPriceAndLogical = (rawP, rawL) => {
    if (!magnetActive || !data || !data.candles || data.candles.length === 0) {
      return { price: rawP, logical: rawL };
    }
    const idx = Math.max(0, Math.min(data.candles.length - 1, Math.round(rawL)));
    const candle = data.candles[idx];
    if (!candle) return { price: rawP, logical: rawL };

    const ohlc = [candle.open, candle.high, candle.low, candle.close];
    let bestP = ohlc[0];
    let minDiff = Infinity;
    ohlc.forEach((p) => {
      const diff = Math.abs(p - rawP);
      if (diff < minDiff) {
        minDiff = diff;
        bestP = p;
      }
    });
    return { price: bestP, logical: idx };
  };

  const findDrawingAt = (x, y) => {
    const chart = chartRef.current;
    const cs = candleRef.current;
    const currentDrawings = drawingsRef.current || drawings || [];
    if (!chart || !cs || currentDrawings.length === 0) return null;
    const timeScale = chart.timeScale();
    const width = canvasRef.current?.clientWidth || 800;

    const logicalRange = timeScale.getVisibleLogicalRange();
    const getXCoord = (logical) => {
      if (logical == null) return null;
      const direct = timeScale.logicalToCoordinate(logical);
      if (direct !== null) return direct;
      if (logicalRange && logicalRange.to !== logicalRange.from) {
        const barW = width / (logicalRange.to - logicalRange.from);
        return (logical - logicalRange.from) * barW;
      }
      return null;
    };

    for (let i = currentDrawings.length - 1; i >= 0; i--) {
      const d = currentDrawings[i];
      const x1 = getXCoord(d.l1);
      const y1 = d.p1 != null ? cs.priceToCoordinate(d.p1) : null;
      const x2 = d.l2 != null ? getXCoord(d.l2) : x1;
      const y2 = d.p2 != null ? cs.priceToCoordinate(d.p2) : y1;

      if (d.type === "hline") {
        if (y1 !== null && Math.abs(y - y1) <= 16) return d;
      } else if (d.type === "vline") {
        if (x1 !== null && Math.abs(x - x1) <= 16) return d;
      } else if (d.type === "trend") {
        if (x1 !== null && y1 !== null && x2 !== null && y2 !== null) {
          if (distToSegment(x, y, x1, y1, x2, y2) <= 18) return d;
          const midX = (x1 + x2) / 2;
          const midY = (y1 + y2) / 2 - 8;
          if (Math.hypot(x - midX, y - midY) <= 24) return d;
        }
      } else if (d.type === "ray") {
        if (x1 !== null && y1 !== null && x2 !== null && y2 !== null) {
          if (distToRay(x, y, x1, y1, x2, y2) <= 18) return d;
        }
      } else if (d.type === "rect" || d.type === "pivbox") {
        if (x1 !== null && y1 !== null && x2 !== null && y2 !== null) {
          const minX = Math.min(x1, x2) - 12;
          const maxX = Math.max(x1, x2) + 12;
          const minY = Math.min(y1, y2) - 12;
          const maxY = Math.max(y1, y2) + 12;
          if (x >= minX && x <= maxX && y >= minY && y <= maxY) return d;
        }
      } else if (d.type === "fib") {
        if (y1 !== null && y2 !== null) {
          const minX = (x1 != null && x2 != null ? Math.min(x1, x2) : 0) - 12;
          const maxX = (x1 != null && x2 != null ? Math.max(x1, x2, width) : width) + 12;
          if (x >= minX && x <= maxX) {
            const lowP = Math.min(d.p1, d.p2);
            const highP = Math.max(d.p1, d.p2);
            const rangeP = highP - lowP;
            const ratios = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1.0];
            for (const r of ratios) {
              const lvlP = d.p1 < d.p2 ? lowP + r * rangeP : highP - r * rangeP;
              const yL = cs.priceToCoordinate(lvlP);
              if (yL !== null && Math.abs(y - yL) <= 14) return d;
            }
          }
        }
      } else if (d.type === "measure") {
        if (x1 !== null && y1 !== null && x2 !== null && y2 !== null) {
          const minX = Math.min(x1, x2) - 8;
          const maxX = Math.max(x1, x2) + 8;
          const minY = Math.min(y1, y2) - 8;
          const maxY = Math.max(y1, y2) + 8;
          if (x >= minX && x <= maxX && y >= minY && y <= maxY) return d;
          if (distToSegment(x, y, x1, y1, x2, y2) <= 18) return d;
        }
      }
    }
    return null;
  };

  const handleDeleteDrawing = useCallback(
    (drawingId) => {
      if (!drawingId) return;
      if (selectedDrawingId === drawingId) {
        setSelectedDrawingId(null);
      }
      setQuickMenu(null);
      setContextMenu(null);
      if (onDeleteDrawing) {
        onDeleteDrawing(drawingId);
      }
      drawingsRef.current = (drawingsRef.current || []).filter((d) => d.id !== drawingId);
      redrawCanvas();
    },
    [selectedDrawingId, onDeleteDrawing, redrawCanvas]
  );

  const handleComeBack = () => {
    anchorRef.current = null;
    isDrawingRef.current = false;
    setCurrentDrawing(null);
    currentDrawingRef.current = null;
    setContextMenu(null);
    setQuickMenu(null);
    if (onSelectTool) {
      onSelectTool("cross");
    }
    redrawCanvas();
  };

  const handleContextMenu = (e) => {
    e.preventDefault();
    e.stopPropagation();

    // Cancel in-progress drawing anchor if any
    const wasDrawingInProgress = Boolean(anchorRef.current || isDrawingRef.current);
    if (wasDrawingInProgress) {
      anchorRef.current = null;
      isDrawingRef.current = false;
      setCurrentDrawing(null);
      currentDrawingRef.current = null;
      redrawCanvas();
    }

    const rect = canvasRef.current?.getBoundingClientRect() || containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Check if right-clicked on an existing drawing
    const hitDrawing = findDrawingAt(x, y);
    const currentDrawings = drawingsRef.current || drawings || [];
    const targetDrawing = hitDrawing || (selectedDrawingId ? currentDrawings.find((d) => d.id === selectedDrawingId) : null);

    if (targetDrawing) {
      setSelectedDrawingId(targetDrawing.id);
    }

    setQuickMenu(null);
    setContextMenu({
      x,
      y,
      drawing: targetDrawing || null,
      activeTool,
      hasDrawings: currentDrawings.length > 0,
      wasDrawingInProgress,
    });
  };

  // Keyboard shortcut: Delete key deletes selected drawing, Escape closes menus or exits tool
  useEffect(() => {
    const handleGlobalClick = (e) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target)) {
        setContextMenu(null);
      }
    };
    const handleGlobalKeyDown = (e) => {
      if (e.key === "Escape") {
        setContextMenu(null);
        setQuickMenu(null);
        if (anchorRef.current || isDrawingRef.current) {
          anchorRef.current = null;
          isDrawingRef.current = false;
          setCurrentDrawing(null);
          currentDrawingRef.current = null;
        }
        if (activeTool !== "cross" && onSelectTool) {
          onSelectTool("cross");
        }
        redrawCanvas();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedDrawingId) {
        handleDeleteDrawing(selectedDrawingId);
      }
    };
    window.addEventListener("mousedown", handleGlobalClick);
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => {
      window.removeEventListener("mousedown", handleGlobalClick);
      window.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [activeTool, onSelectTool, selectedDrawingId, redrawCanvas, handleDeleteDrawing]);

  const handleContainerMouseMove = (e) => {
    if (activeTool !== "cross") return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const hit = findDrawingAt(x, y);
    if ((hit?.id || null) !== (hoveredDrawing?.id || null)) {
      setHoveredDrawing(hit || null);
    }
  };

  const handleDoubleClick = (e) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const target = findDrawingAt(x, y);
    if (target) {
      setSelectedDrawingId(target.id);
      setQuickMenu(null);
      if (onOpenDrawingSettings) onOpenDrawingSettings(target);
      e.preventDefault();
      e.stopPropagation();
      setTimeout(redrawCanvas, 20);
    }
  };

  const handleTouchStart = (e) => {
    if (!canvasRef.current || !e.touches || e.touches.length === 0) return;
    const t = e.touches[0];
    const rect = canvasRef.current.getBoundingClientRect();
    const x = t.clientX - rect.left;
    const y = t.clientY - rect.top;
    const now = Date.now();

    if (lastTapRef.current && now - lastTapRef.current.time < 380) {
      const dx = x - lastTapRef.current.x;
      const dy = y - lastTapRef.current.y;
      if (Math.hypot(dx, dy) < 32) {
        // Double-tap triggered!
        const target = findDrawingAt(x, y);
        if (target) {
          setSelectedDrawingId(target.id);
          setQuickMenu(null);
          if (onOpenDrawingSettings) onOpenDrawingSettings(target);
          e.preventDefault();
          e.stopPropagation();
          lastTapRef.current = null;
          setTimeout(redrawCanvas, 20);
          return;
        }
      }
    }
    lastTapRef.current = { time: now, x, y };
  };

  const handleMouseDown = (e) => {
    if (e.button !== 0) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (activeTool === "cross") {
      const clickedDrawing = findDrawingAt(x, y);
      if (clickedDrawing) {
        setSelectedDrawingId(clickedDrawing.id);
        setQuickMenu({ x, y, drawing: clickedDrawing });
        setTimeout(redrawCanvas, 20);
      } else {
        if (selectedDrawingId) {
          setSelectedDrawingId(null);
          setQuickMenu(null);
          setTimeout(redrawCanvas, 20);
        }
      }
      return;
    }

    const chart = chartRef.current;
    const cs = candleRef.current;
    if (!chart || !cs) return;

    const rawP = cs.coordinateToPrice(y);
    const rawL = chart.timeScale().coordinateToLogical(x);
    if (rawP == null || rawL == null) return;

    const { price, logical } = snapPriceAndLogical(rawP, rawL);

    // Single-click tools: Horizontal line & Vertical line
    if (activeTool === "hline") {
      const hline = {
        id: `hline-${Date.now()}`,
        type: "hline",
        l1: logical,
        p1: price,
        color: "#F59E0B",
      };
      const currentList = drawingsRef.current || drawings || [];
      const nextDrawings = [...currentList, hline];
      drawingsRef.current = nextDrawings;
      if (onUpdateDrawings) onUpdateDrawings(nextDrawings);
      redrawCanvas();
      return;
    }

    if (activeTool === "vline") {
      const vline = {
        id: `vline-${Date.now()}`,
        type: "vline",
        l1: logical,
        p1: price,
        color: "#06B6D4",
      };
      const currentList = drawingsRef.current || drawings || [];
      const nextDrawings = [...currentList, vline];
      drawingsRef.current = nextDrawings;
      if (onUpdateDrawings) onUpdateDrawings(nextDrawings);
      redrawCanvas();
      return;
    }

    // Two-point tools (trend, ray, rect, pivbox, fib, measure)
    if (!anchorRef.current) {
      // First click: anchor 1
      isDrawingRef.current = true;
      anchorRef.current = { logical, price, startX: x, startY: y, tool: activeTool };
      const initial = {
        type: activeTool,
        l1: logical,
        p1: price,
        l2: logical,
        p2: price,
        color: activeTool === "pivbox" ? "#06B6D4" : activeTool === "ray" ? "#A855F7" : "#F59E0B",
      };
      currentDrawingRef.current = initial;
      setCurrentDrawing(initial);
      redrawCanvas();
    } else {
      // Second click: anchor 2 (complete drawing)
      const finished = {
        id: `${activeTool}-${Date.now()}`,
        type: anchorRef.current.tool || activeTool,
        l1: anchorRef.current.logical,
        p1: anchorRef.current.price,
        l2: logical,
        p2: price,
        color: activeTool === "pivbox" ? "#06B6D4" : activeTool === "ray" ? "#A855F7" : "#F59E0B",
      };
      isDrawingRef.current = false;
      anchorRef.current = null;
      currentDrawingRef.current = null;
      setCurrentDrawing(null);

      const currentList = drawingsRef.current || drawings || [];
      const nextDrawings = [...currentList, finished];
      drawingsRef.current = nextDrawings;
      if (onUpdateDrawings) onUpdateDrawings(nextDrawings);
      if (finished.type === "pivbox" && onSelectRegionPivots) onSelectRegionPivots(finished);
      redrawCanvas();
    }
  };

  const handleMouseMove = (e) => {
    if (!isDrawingRef.current || !anchorRef.current) return;
    const chart = chartRef.current;
    const cs = candleRef.current;
    if (!chart || !cs) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const rawP = cs.coordinateToPrice(y);
    const rawL = chart.timeScale().coordinateToLogical(x);
    if (rawP == null || rawL == null) return;

    const { price, logical } = snapPriceAndLogical(rawP, rawL);

    const updated = {
      type: anchorRef.current.tool || activeTool,
      l1: anchorRef.current.logical,
      p1: anchorRef.current.price,
      l2: logical,
      p2: price,
      color: activeTool === "pivbox" ? "#06B6D4" : activeTool === "ray" ? "#A855F7" : "#F59E0B",
    };
    currentDrawingRef.current = updated;
    setCurrentDrawing(updated);
    redrawCanvas();
  };

  const handleMouseUp = (e) => {
    if (e.button !== 0) return;
    if (!isDrawingRef.current || !anchorRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const dist = Math.hypot(x - anchorRef.current.startX, y - anchorRef.current.startY);
    if (dist > 15) {
      const chart = chartRef.current;
      const cs = candleRef.current;
      if (!chart || !cs) return;

      const rawP = cs.coordinateToPrice(y);
      const rawL = chart.timeScale().coordinateToLogical(x);
      if (rawP == null || rawL == null) return;
      const { price, logical } = snapPriceAndLogical(rawP, rawL);

      const finished = {
        id: `${activeTool}-${Date.now()}`,
        type: anchorRef.current.tool || activeTool,
        l1: anchorRef.current.logical,
        p1: anchorRef.current.price,
        l2: logical,
        p2: price,
        color: activeTool === "pivbox" ? "#06B6D4" : activeTool === "ray" ? "#A855F7" : "#F59E0B",
      };
      isDrawingRef.current = false;
      anchorRef.current = null;
      currentDrawingRef.current = null;
      setCurrentDrawing(null);

      const currentList = drawingsRef.current || drawings || [];
      const nextDrawings = [...currentList, finished];
      drawingsRef.current = nextDrawings;
      if (onUpdateDrawings) onUpdateDrawings(nextDrawings);
      if (finished.type === "pivbox" && onSelectRegionPivots) onSelectRegionPivots(finished);
      redrawCanvas();
    }
  };

  const lastBar = data?.candles && data.candles.length > 0 ? data.candles[data.candles.length - 1] : null;

  return (
    <div
      className="relative h-full w-full select-none"
      data-testid="liquidity-chart-container"
      onMouseMove={handleContainerMouseMove}
      onDoubleClick={handleDoubleClick}
      onTouchStart={handleTouchStart}
      onContextMenu={handleContextMenu}
    >
      {/* Interactive Indicator Legend with Delete Buttons */}
      <IndicatorLegendOverlay
        indConfig={indConfig}
        onDeleteIndicator={onDeleteIndicator}
        onToggleIndicator={onToggleIndicator}
        onOpenSettings={onOpenIndicatorSettings}
        onClearAllIndicators={onClearAllIndicators}
        lastBar={lastBar}
        data={data}
      />

      {/* Quick Action Floating Bar for Selected Drawing */}
      {quickMenu && (
        <div
          style={{
            position: "absolute",
            left: Math.max(10, Math.min((canvasRef.current?.clientWidth || 600) - 150, quickMenu.x - 60)),
            top: Math.max(10, quickMenu.y - 42),
          }}
          className="z-30 flex items-center gap-1 rounded-lg border border-white/20 bg-[#090D14]/95 p-1 shadow-2xl backdrop-blur-md animate-in fade-in duration-100"
        >
          <button
            type="button"
            onClick={() => {
              if (onOpenDrawingSettings) onOpenDrawingSettings(quickMenu.drawing);
              setQuickMenu(null);
            }}
            title="Drawing Settings (Double-Tap)"
            className="flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[10px] text-slate-200 hover:bg-white/10 hover:text-white"
          >
            <Settings className="h-3 w-3 text-amber-400" /> Settings
          </button>
          <div className="h-3 w-[1px] bg-white/20" />
          <button
            type="button"
            onClick={() => {
              handleDeleteDrawing(quickMenu.drawing.id);
            }}
            title="Delete Drawing (Del)"
            className="flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] text-rose-400 hover:bg-rose-500/20"
          >
            <Trash2 className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => setQuickMenu(null)}
            className="rounded p-0.5 text-slate-500 hover:text-white"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Right-Click Context Menu for Drawing Tools */}
      {contextMenu && (
        <div
          ref={contextMenuRef}
          style={{
            position: "absolute",
            left: Math.max(10, Math.min((canvasRef.current?.clientWidth || 600) - 170, contextMenu.x)),
            top: Math.max(10, Math.min((canvasRef.current?.clientHeight || 400) - 140, contextMenu.y)),
          }}
          className="z-50 flex flex-col gap-0.5 min-w-[170px] rounded-xl border border-white/20 bg-[#090D14]/98 p-1.5 shadow-2xl backdrop-blur-md animate-in fade-in zoom-in-95 duration-100 font-mono select-none"
        >
          {/* Header indicator if a drawing is targeted */}
          {contextMenu.drawing && (
            <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 border-b border-white/[0.08] mb-1 flex items-center justify-between">
              <span>{TOOL_NAMES[contextMenu.drawing.type] || contextMenu.drawing.type.toUpperCase()}</span>
              {contextMenu.drawing.p1 != null && (
                <span className="text-[9px] text-amber-400 font-normal">
                  {contextMenu.drawing.p1.toFixed(1)}
                </span>
              )}
            </div>
          )}

          {/* 1. Delete Option */}
          {(contextMenu.drawing || contextMenu.hasDrawings) && (
            <button
              type="button"
              data-testid="ctx-delete-drawing"
              onClick={() => {
                const currentDrawings = drawingsRef.current || drawings || [];
                const idToDelete = contextMenu.drawing?.id || (currentDrawings.length > 0 ? currentDrawings[currentDrawings.length - 1]?.id : null);
                if (idToDelete) handleDeleteDrawing(idToDelete);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors text-left"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{contextMenu.drawing ? "Delete" : "Delete Drawing"}</span>
              <span className="ml-auto text-[9px] text-rose-400/60 font-sans">Del</span>
            </button>
          )}

          {/* 2. Come back Option */}
          <button
            type="button"
            data-testid="ctx-come-back"
            onClick={handleComeBack}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/15 hover:text-amber-200 transition-colors text-left"
          >
            <CornerUpLeft className="h-3.5 w-3.5 text-amber-400" />
            <span>Come back</span>
            <span className="ml-auto text-[9px] text-amber-400/60 font-sans">Esc</span>
          </button>

          {/* 3. Share / Snapshot (Copy image & Download PNG) */}
          <button
            type="button"
            data-testid="ctx-share-snapshot"
            onClick={async () => {
              setContextMenu(null);
              if (apiRef?.current?.takeSnapshot) {
                await apiRef.current.takeSnapshot();
              }
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-emerald-400 hover:bg-emerald-500/15 hover:text-emerald-300 transition-colors text-left"
          >
            <Camera className="h-3.5 w-3.5 text-emerald-400" />
            <span>Share / Snapshot</span>
          </button>

          {/* 3. Settings Option (if drawing is clicked) */}
          {contextMenu.drawing && (
            <button
              type="button"
              data-testid="ctx-drawing-settings"
              onClick={() => {
                if (onOpenDrawingSettings) onOpenDrawingSettings(contextMenu.drawing);
                setContextMenu(null);
                setQuickMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors text-left"
            >
              <Settings className="h-3.5 w-3.5 text-slate-400" />
              <span>Settings</span>
            </button>
          )}
        </div>
      )}

      <div ref={containerRef} className="h-full w-full" data-testid="liquidity-chart" />
      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onDoubleClick={handleDoubleClick}
        onTouchStart={handleTouchStart}
        onContextMenu={handleContextMenu}
        className={`absolute inset-0 h-full w-full z-10 ${
          activeTool !== "cross"
            ? "cursor-crosshair pointer-events-auto"
            : hoveredDrawing
            ? "cursor-pointer pointer-events-auto"
            : "pointer-events-none"
        }`}
      />
    </div>
  );
};
