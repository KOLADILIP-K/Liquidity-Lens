import { useEffect, useRef, useState, useCallback } from "react";
import {
  createChart,
  ColorType,
  CrosshairMode,
  LineStyle,
  PriceScaleMode,
} from "lightweight-charts";
import { IndicatorLegendOverlay } from "./IndicatorLegendOverlay";
import { Settings, Trash2, X, CornerUpLeft, Camera } from "lucide-react";
import { decimalsFor } from "@/data/registry";
import { calculateHeikinAshi } from "@/lib/indicators";

const TOOL_NAMES = {
  trend: "Trendline",
  hline: "Horizontal Line",
  vline: "Vertical Line",
  ray: "Ray Line",
  channel: "Parallel Channel",
  rect: "Zone Box",
  pivbox: "Region Pivots",
  fib: "Fib Retracement",
  long_pos: "Long Position",
  short_pos: "Short Position",
  brush: "Brush",
  text: "Text Note",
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

function formatDuration(secDiff) {
  const abs = Math.abs(Math.round(secDiff));
  if (abs < 60) return `${abs}s`;
  const mins = Math.floor(abs / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remM = mins % 60;
  if (hrs < 24) return remM ? `${hrs}h ${remM}m` : `${hrs}h`;
  const days = Math.floor(hrs / 24);
  const remH = hrs % 24;
  return remH ? `${days}d ${remH}h` : `${days}d`;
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
  // TradingView Chart & Scale Controls
  chartType = "candles",
  scaleMode = "normal",
  autoScale = true,
  syncRef = null,
  showTimeScale = true,
  hoverTime = null,
  onCrosshairMoveGlobal,
  // Drawing Tools
  activeTool = "cross",
  onSelectTool,
  magnetActive = false,
  lockDrawings = false,
  hideDrawings = false,
  drawings = [],
  onUpdateDrawings,
  onSelectRegionPivots,
  // Bar Replay
  isPickingReplay = false,
  onReplayPickBar,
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
  const chartTypeRef = useRef(null);
  const volSeriesRef = useRef(null);

  // Indicator series refs
  const indSeriesRef = useRef({});
  const linesRef = useRef([]);
  const candleCloseMapRef = useRef(new Map());
  const candleByTimeRef = useRef(new Map());
  const lastSymbolTfRef = useRef("");

  // Drawing & drag state
  const [currentDrawing, setCurrentDrawing] = useState(null);
  const [selectedDrawingId, setSelectedDrawingId] = useState(null);
  const [quickMenu, setQuickMenu] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const contextMenuRef = useRef(null);
  const [hoveredDrawing, setHoveredDrawing] = useState(null);
  const isDrawingRef = useRef(false);
  const anchorRef = useRef(null);
  const dragEditRef = useRef(null); // { id, mode: 'p1'|'p2'|'move', startL, startP, orig }
  const lastTapRef = useRef(null);

  // Keep refs for latest drawings, current drawing, and redraw callback
  const drawingsRef = useRef(drawings);
  drawingsRef.current = drawings;
  const currentDrawingRef = useRef(currentDrawing);
  currentDrawingRef.current = currentDrawing;
  const redrawRef = useRef(null);

  const priceDec = decimalsFor(data?.symbol || "NIFTY 50");

  // Refs for callbacks & props
  const stateRef = useRef({
    data,
    showBSL,
    showSSL,
    selectedZone,
    indConfig,
    hideDrawings,
    priceDec,
  });
  stateRef.current = {
    data,
    showBSL,
    showSSL,
    selectedZone,
    indConfig,
    hideDrawings,
    priceDec,
  };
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
    const {
      data: d,
      showBSL: sb,
      showSSL: ss,
      selectedZone: selZ,
      indConfig: ic,
      hideDrawings: hd,
      priceDec: dec,
    } = stateRef.current;

    const fmt = (v) => (v != null && !isNaN(v) ? Number(v).toFixed(dec) : "0");

    // -------------------------------------------------------------
    // 0. Watermark (e.g. NIFTY 50 · 15m)
    // -------------------------------------------------------------
    if (d?.symbol) {
      ctx.save();
      ctx.font = "bold 32px 'IBM Plex Mono', 'JetBrains Mono', monospace";
      ctx.fillStyle = "rgba(148, 163, 184, 0.065)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${d.symbol} · ${d.timeframe || "15m"}`, width * 0.46, height * 0.48);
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

        if (yTop === null && yBottom === null && yMid === null) return;

        if (yMid === null && yTop !== null && yBottom !== null) yMid = (yTop + yBottom) / 2;
        if (yTop === null && yMid !== null && yBottom !== null) yTop = yMid - Math.abs(yBottom - yMid);
        if (yBottom === null && yMid !== null && yTop !== null) yBottom = yMid + Math.abs(yMid - yTop);
        if (yTop === null && yMid !== null) yTop = yMid - 10;
        if (yBottom === null && yMid !== null) yBottom = yMid + 10;
        if (yMid === null) yMid = (yTop + yBottom) / 2;

        const topY = Math.min(yTop, yBottom);
        const boxH = Math.max(Math.abs(yBottom - yTop), 8);

        let xStart = 0;
        if (z.firstIdx != null) {
          const coord = timeScale.logicalToCoordinate(z.firstIdx);
          if (coord !== null) xStart = Math.max(0, coord);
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
        const gradient = ctx.createLinearGradient(xStart, topY, xStart + boxW, topY);
        gradient.addColorStop(0, `rgba(${rgb}, ${baseAlpha * 1.3})`);
        gradient.addColorStop(1, `rgba(${rgb}, ${baseAlpha * 0.7})`);
        ctx.fillStyle = gradient;
        ctx.fillRect(xStart, topY, boxW, boxH);

        ctx.strokeStyle = isSel
          ? `rgba(${rgb}, 0.95)`
          : z.status === "Swept"
          ? `rgba(${rgb}, 0.35)`
          : `rgba(${rgb}, 0.65)`;
        ctx.lineWidth = isSel ? 1.5 : 1;
        if (z.status === "Swept") ctx.setLineDash([4, 4]);
        ctx.strokeRect(xStart, topY, boxW, boxH);

        if (yMid !== null) {
          ctx.beginPath();
          ctx.strokeStyle = isSel ? `rgba(${rgb}, 1.0)` : `rgba(${rgb}, 0.5)`;
          ctx.setLineDash([3, 3]);
          ctx.moveTo(xStart, yMid);
          ctx.lineTo(width, yMid);
          ctx.stroke();
        }

        const tagText = `${z.side} ${fmt(z.price)} · ${z.status || "Untouched"}`;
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
    if (!hd) {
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

      allDrawings.forEach((drw) => {
        // Brush freehand polyline
        if (drw.type === "brush") {
          if (!drw.pts || drw.pts.length < 2) return;
          ctx.save();
          ctx.strokeStyle = drw.color || "#38BDF8";
          ctx.lineWidth = drw.lineWidth || 2;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          let started = false;
          drw.pts.forEach((pt) => {
            const px = getXCoord(pt.l);
            const py = cs.priceToCoordinate(pt.p);
            if (px != null && py != null) {
              if (!started) {
                ctx.moveTo(px, py);
                started = true;
              } else {
                ctx.lineTo(px, py);
              }
            }
          });
          ctx.stroke();
          ctx.restore();
          return;
        }

        const x1 = getXCoord(drw.l1);
        const y1 = drw.p1 != null ? cs.priceToCoordinate(drw.p1) : null;
        const x2 = drw.l2 != null ? getXCoord(drw.l2) : x1;
        const y2 = drw.p2 != null ? cs.priceToCoordinate(drw.p2) : y1;

        if (drw.type === "hline") {
          if (y1 === null) return;
        } else if (drw.type === "vline") {
          if (x1 === null) return;
        } else if (drw.type === "text") {
          if (x1 === null || y1 === null) return;
        } else {
          if (x1 === null || y1 === null || x2 === null || y2 === null) return;
        }

        const isSelected = selectedDrawingId === drw.id;
        const dColor = drw.color || "#F59E0B";
        const dWidth = drw.lineWidth || 2;

        ctx.save();
        if (drw.lineStyle === "dashed") ctx.setLineDash([6, 4]);
        else if (drw.lineStyle === "dotted") ctx.setLineDash([2, 3]);
        else if (drw.type !== "hline" && drw.type !== "vline" && drw.type !== "pivbox") {
          ctx.setLineDash([]);
        }

        // Trendline
        if (drw.type === "trend") {
          ctx.strokeStyle = dColor;
          ctx.lineWidth = dWidth;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          ctx.fillStyle = dColor;
          ctx.beginPath();
          ctx.arc(x1, y1, 2.5, 0, Math.PI * 2);
          ctx.arc(x2, y2, 2.5, 0, Math.PI * 2);
          ctx.fill();

          const dP = fmt(drw.p2 - drw.p1);
          const dPct = (((drw.p2 - drw.p1) / (drw.p1 || 1)) * 100).toFixed(2);
          ctx.fillStyle = dColor;
          ctx.font = "10px 'IBM Plex Mono', monospace";
          const sign = drw.p2 - drw.p1 >= 0 ? "+" : "";
          const txt = drw.label ? `${drw.label} | ${sign}${dP} (${dPct}%)` : `${sign}${dP} (${dPct}%)`;
          ctx.fillText(txt, (x1 + x2) / 2, (y1 + y2) / 2 - 8);
        }

        // Parallel Channel
        else if (drw.type === "channel") {
          const offsetY = Math.max(24, Math.abs(y2 - y1) * 0.45 + 28);
          const dir = y2 <= y1 ? 1 : -1;
          const cy1 = y1 + dir * offsetY;
          const cy2 = y2 + dir * offsetY;

          ctx.fillStyle = hexToRgba(dColor, 0.12);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.lineTo(x2, cy2);
          ctx.lineTo(x1, cy1);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = dColor;
          ctx.lineWidth = dWidth;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.moveTo(x1, cy1);
          ctx.lineTo(x2, cy2);
          ctx.stroke();

          // Median dashed line
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x1, (y1 + cy1) / 2);
          ctx.lineTo(x2, (y2 + cy2) / 2);
          ctx.stroke();
        }

        // Horizontal Line
        else if (drw.type === "hline") {
          ctx.strokeStyle = dColor;
          ctx.lineWidth = dWidth;
          if (!drw.lineStyle || drw.lineStyle === "dashed") ctx.setLineDash([5, 3]);
          ctx.beginPath();
          ctx.moveTo(0, y1);
          ctx.lineTo(width, y1);
          ctx.stroke();

          ctx.fillStyle = dColor;
          ctx.font = "10px 'IBM Plex Mono', monospace";
          const txt = drw.label ? `${drw.label}: ${fmt(drw.p1)}` : `H-Line: ${fmt(drw.p1)}`;
          ctx.fillText(txt, 12, y1 - 4);
        }

        // Vertical Line
        else if (drw.type === "vline") {
          ctx.strokeStyle = dColor;
          ctx.lineWidth = dWidth;
          if (!drw.lineStyle || drw.lineStyle === "dashed") ctx.setLineDash([5, 3]);
          ctx.beginPath();
          ctx.moveTo(x1, 0);
          ctx.lineTo(x1, height);
          ctx.stroke();

          ctx.fillStyle = dColor;
          ctx.font = "10px 'IBM Plex Mono', monospace";
          ctx.fillText(drw.label || `Marker`, x1 + 5, 24);
        }

        // Ray Line
        else if (drw.type === "ray") {
          ctx.strokeStyle = dColor;
          ctx.lineWidth = dWidth;
          const dx = x2 - x1;
          const dy = y2 - y1;
          const dist = Math.hypot(dx, dy);

          ctx.beginPath();
          ctx.moveTo(x1, y1);
          if (dist > 1) {
            const extendLength = Math.max(width, height) * 3;
            ctx.lineTo(x1 + (dx / dist) * extendLength, y1 + (dy / dist) * extendLength);
          } else {
            ctx.lineTo(x2, y2);
          }
          ctx.stroke();

          if (dist > 8) {
            ctx.fillStyle = dColor;
            ctx.beginPath();
            ctx.arc(x2, y2, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }

          if (drw.label) {
            ctx.fillStyle = dColor;
            ctx.font = "10px 'IBM Plex Mono', monospace";
            ctx.fillText(drw.label, x1 + 8, y1 - 6);
          }
        }

        // Long & Short Position Risk/Reward Tool
        else if (drw.type === "long_pos" || drw.type === "short_pos") {
          const isLong = drw.type === "long_pos";
          const entryP = drw.p1;
          const targetP = drw.p2;
          const boxLeft = Math.min(x1, x2);
          const boxRight = Math.max(x1, x2, boxLeft + 70);
          const boxW = boxRight - boxLeft;

          const reward = Math.abs(targetP - entryP);
          // Default symmetric 1:2 risk if dragging target, or explicit stop
          const risk = Math.max(reward * 0.5, Math.abs(entryP) * 0.002);
          const stopP = isLong ? entryP - risk : entryP + risk;

          const yEntry = y1;
          const yTarget = y2;
          const yStop = cs.priceToCoordinate(stopP) ?? (isLong ? y1 + Math.abs(y2 - y1) * 0.5 : y1 - Math.abs(y2 - y1) * 0.5);

          // Profit Zone (Emerald)
          const tpTop = Math.min(yEntry, yTarget);
          const tpH = Math.max(4, Math.abs(yTarget - yEntry));
          ctx.fillStyle = "rgba(16, 185, 129, 0.20)";
          ctx.fillRect(boxLeft, tpTop, boxW, tpH);
          ctx.strokeStyle = "rgba(16, 185, 129, 0.85)";
          ctx.lineWidth = 1;
          ctx.strokeRect(boxLeft, tpTop, boxW, tpH);

          // Loss Zone (Rose)
          const slTop = Math.min(yEntry, yStop);
          const slH = Math.max(4, Math.abs(yStop - yEntry));
          ctx.fillStyle = "rgba(244, 63, 94, 0.20)";
          ctx.fillRect(boxLeft, slTop, boxW, slH);
          ctx.strokeStyle = "rgba(244, 63, 94, 0.85)";
          ctx.strokeRect(boxLeft, slTop, boxW, slH);

          // Entry Line
          ctx.strokeStyle = "#E2E8F0";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(boxLeft, yEntry);
          ctx.lineTo(boxRight, yEntry);
          ctx.stroke();

          // Labels
          const rr = risk > 0 ? (reward / risk).toFixed(2) : "2.00";
          const tpPct = ((reward / (entryP || 1)) * 100).toFixed(2);
          const slPct = ((risk / (entryP || 1)) * 100).toFixed(2);
          ctx.font = "bold 9.5px 'IBM Plex Mono', monospace";
          ctx.fillStyle = "#34D399";
          ctx.fillText(`TP ${fmt(targetP)} (+${tpPct}%) · R:R 1:${rr}`, boxLeft + 6, tpTop + 12);
          ctx.fillStyle = "#FB7185";
          ctx.fillText(`SL ${fmt(stopP)} (-${slPct}%)`, boxLeft + 6, slTop + slH - 4);
        }

        // Text Note
        else if (drw.type === "text") {
          const label = drw.label || "Note";
          ctx.font = "bold 11px 'IBM Plex Mono', monospace";
          const tw = ctx.measureText(label).width;
          ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
          ctx.strokeStyle = dColor;
          ctx.lineWidth = 1;
          ctx.fillRect(x1 - 4, y1 - 14, tw + 12, 20);
          ctx.strokeRect(x1 - 4, y1 - 14, tw + 12, 20);
          ctx.fillStyle = dColor;
          ctx.fillText(label, x1 + 2, y1);
        }

        // Zone Box / Rectangle
        else if (drw.type === "rect" && x2 !== null && y2 !== null) {
          const left = Math.min(x1, x2);
          const top = Math.min(y1, y2);
          const w = Math.abs(x2 - x1);
          const h = Math.abs(y2 - y1);
          const fillAlpha = drw.opacity != null ? drw.opacity : 0.14;

          ctx.fillStyle = hexToRgba(dColor, fillAlpha);
          ctx.strokeStyle = dColor;
          ctx.lineWidth = dWidth;
          ctx.fillRect(left, top, w, h);
          ctx.strokeRect(left, top, w, h);

          ctx.fillStyle = dColor;
          ctx.font = "10px 'IBM Plex Mono', monospace";
          const pts = fmt(Math.abs(drw.p2 - drw.p1));
          const txt = drw.label ? `${drw.label} (${pts})` : `Zone: ${pts}`;
          ctx.fillText(txt, left + 6, top + 14);
        }

        // Region Pivots Box
        else if (drw.type === "pivbox" && x2 !== null && y2 !== null) {
          const left = Math.min(x1, x2);
          const top = Math.min(y1, y2);
          const w = Math.abs(x2 - x1);
          const h = Math.abs(y2 - y1);
          const fillAlpha = drw.opacity != null ? drw.opacity : 0.15;

          ctx.fillStyle = hexToRgba(dColor, fillAlpha);
          ctx.strokeStyle = dColor;
          ctx.lineWidth = dWidth;
          if (!drw.lineStyle || drw.lineStyle === "dashed") ctx.setLineDash([5, 3]);
          ctx.fillRect(left, top, w, h);
          ctx.strokeRect(left, top, w, h);

          ctx.fillStyle = dColor;
          ctx.font = "10px 'IBM Plex Mono', monospace";
          const spanP = fmt(Math.max(drw.p1, drw.p2) - Math.min(drw.p1, drw.p2));
          const txt = drw.label ? `${drw.label} | ${spanP}` : `⊞ Region Pivots: ${spanP}`;
          ctx.fillText(txt, left + 6, top - 6);
        }

        // Fibonacci Retracement
        else if (drw.type === "fib" && x2 !== null && y2 !== null) {
          const lowP = Math.min(drw.p1, drw.p2);
          const highP = Math.max(drw.p1, drw.p2);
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
            const levelPrice = drw.p1 < drw.p2 ? lowP + r * rangeP : highP - r * rangeP;
            const yLvl = cs.priceToCoordinate(levelPrice);
            if (yLvl !== null) {
              ctx.strokeStyle = drw.color || col;
              ctx.lineWidth = r === 0.5 || r === 0.618 ? Math.max(dWidth, 1.5) : Math.max(dWidth - 0.5, 1);
              ctx.setLineDash(r === 0 || r === 1 ? [] : [4, 4]);
              ctx.beginPath();
              ctx.moveTo(leftX, yLvl);
              ctx.lineTo(rightX, yLvl);
              ctx.stroke();

              ctx.fillStyle = drw.color || col;
              ctx.font = "10px 'IBM Plex Mono', monospace";
              ctx.fillText(`${(r * 100).toFixed(1)}% (${fmt(levelPrice)})`, leftX + 6, yLvl - 3);
            }
          });
        }

        // Measurement Ruler (Price + % + Bars + Duration)
        else if (drw.type === "measure" && x2 !== null && y2 !== null) {
          const left = Math.min(x1, x2);
          const top = Math.min(y1, y2);
          const w = Math.abs(x2 - x1);
          const h = Math.abs(y2 - y1);
          const dP = drw.p2 - drw.p1;
          const dPct = ((dP / (drw.p1 || 1)) * 100).toFixed(2);
          const barsCount = Math.abs(Math.round(drw.l2 - drw.l1));

          let durText = "";
          if (d?.candles && d.candles.length > 0) {
            const i1 = Math.max(0, Math.min(d.candles.length - 1, Math.round(drw.l1)));
            const i2 = Math.max(0, Math.min(d.candles.length - 1, Math.round(drw.l2)));
            const t1 = d.candles[i1]?.time;
            const t2 = d.candles[i2]?.time;
            if (typeof t1 === "number" && typeof t2 === "number") {
              durText = ` · ${formatDuration(t2 - t1)}`;
            }
          }

          ctx.fillStyle = dP >= 0 ? "rgba(16, 185, 129, 0.16)" : "rgba(244, 63, 94, 0.16)";
          ctx.strokeStyle = dP >= 0 ? "#10B981" : "#F43F5E";
          ctx.lineWidth = dWidth;
          ctx.fillRect(left, top, w, h);
          ctx.strokeRect(left, top, w, h);

          // Center arrows
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          const labelText = `${dP > 0 ? "+" : ""}${fmt(dP)} (${dPct}%) | ${barsCount} bars${durText}`;
          ctx.font = "bold 10.5px 'IBM Plex Mono', monospace";
          const tw = ctx.measureText(labelText).width;
          const badgeX = Math.max(6, Math.min(width - tw - 16, left + w / 2 - tw / 2));
          const badgeY = Math.max(18, top + h / 2);

          ctx.fillStyle = dP >= 0 ? "rgba(6, 78, 59, 0.92)" : "rgba(136, 19, 55, 0.92)";
          ctx.fillRect(badgeX - 6, badgeY - 12, tw + 12, 18);
          ctx.fillStyle = "#FFFFFF";
          ctx.fillText(labelText, badgeX, badgeY);
        }

        // Selection Handles
        if (isSelected) {
          ctx.fillStyle = "#FFFFFF";
          ctx.strokeStyle = "#000000";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(x1, y1, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          if (x2 !== null && y2 !== null && drw.type !== "hline" && drw.type !== "vline" && drw.type !== "text") {
            ctx.beginPath();
            ctx.arc(x2, y2, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }

        ctx.restore();
      });
    }

    // -------------------------------------------------------------
    // 3. ICT Killzones & Session Structure (Shaded Boxes, Projections, Sweeps)
    // -------------------------------------------------------------
    if (ic?.showIctKillzones && d?.candles && d.candles.length > 0) {
      const isNifty = d.symbol === "NIFTY 50" || (d.candles[0]?.rawTime && d.candles[0].rawTime.includes("09:15"));
      const visibleRange = timeScale.getVisibleLogicalRange();
      const minVisIdx = visibleRange ? Math.max(0, Math.floor(visibleRange.from) - 25) : 0;
      const maxVisIdx = visibleRange ? Math.min(d.candles.length - 1, Math.ceil(visibleRange.to) + 25) : d.candles.length - 1;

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
        if (!daysMap.has(dateStr)) daysMap.set(dateStr, []);
        daysMap.get(dateStr).push({ candle: c, idx, hours, mins, totalMins });
      }

      const sessionsConfig = isNifty
        ? [
            {
              id: "nse_open",
              title: "NSE Open KZ (09:15–10:30)",
              startMins: 555,
              endMins: 630,
              color: "#06B6D4",
              fillColor: "rgba(6, 182, 212, 0.14)",
              borderColor: "#06B6D4",
            },
            {
              id: "midday",
              title: "Midday Range (11:30–13:00)",
              startMins: 690,
              endMins: 780,
              color: "#F59E0B",
              fillColor: "rgba(245, 158, 11, 0.12)",
              borderColor: "#F59E0B",
            },
            {
              id: "london_overlap",
              title: "London Overlap (13:00–15:30)",
              startMins: 780,
              endMins: 930,
              color: "#A855F7",
              fillColor: "rgba(168, 85, 247, 0.14)",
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
              fillColor: "rgba(59, 130, 246, 0.12)",
              borderColor: "#3B82F6",
            },
            {
              id: "london",
              title: "London KZ (07:00–10:00 UTC)",
              startMins: 420,
              endMins: 600,
              color: "#A855F7",
              fillColor: "rgba(168, 85, 247, 0.12)",
              borderColor: "#A855F7",
            },
            {
              id: "nyam",
              title: "NYAM KZ (13:30–15:00 UTC)",
              startMins: 810,
              endMins: 900,
              color: "#06B6D4",
              fillColor: "rgba(6, 182, 212, 0.12)",
              borderColor: "#06B6D4",
            },
            {
              id: "nypm",
              title: "NYPM KZ (17:30–20:00 UTC)",
              startMins: 1050,
              endMins: 1200,
              color: "#EC4899",
              fillColor: "rgba(236, 72, 153, 0.12)",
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

        if (dayLastIdx < minVisIdx || dayFirstIdx > maxVisIdx) {
          prevDayCandles = dayCandles;
          continue;
        }

        const coordDayStart = timeScale.logicalToCoordinate(dayFirstIdx);
        if (coordDayStart !== null && coordDayStart > 0 && coordDayStart < width && dIdx > 0) {
          ctx.save();
          ctx.strokeStyle = "rgba(255, 255, 255, 0.10)";
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(coordDayStart - 6, 0);
          ctx.lineTo(coordDayStart - 6, height);
          ctx.stroke();
          ctx.restore();
        }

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
          const x1 = cX1 !== null ? cX1 - barW * 0.45 : cX2 - (lastIdx - firstIdx + 0.5) * barW;
          const x2 = cX2 !== null ? cX2 + barW * 0.45 : cX1 + (lastIdx - firstIdx + 0.5) * barW;

          if (x2 < -20 || x1 > width + 20) return;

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
          ctx.fillStyle = sess.fillColor;
          ctx.fillRect(boxLeft, top, boxW, boxH);

          ctx.strokeStyle = sess.borderColor;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([4, 4]);
          ctx.strokeRect(boxLeft, top, boxW, boxH);

          if (x1 >= 0 && x1 < width - 70) {
            ctx.fillStyle = sess.color;
            ctx.font = "bold 9.5px 'IBM Plex Mono', monospace";
            ctx.textAlign = "left";
            ctx.textBaseline = "top";
            ctx.fillText(sess.title, x1 + 5, top + 4);
          }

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

            ctx.beginPath();
            ctx.strokeStyle = isNearPdh ? "#F43F5E" : sess.borderColor;
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 3]);
            ctx.moveTo(x2, yTop);
            ctx.lineTo(lineEndX, yTop);
            ctx.stroke();

            if (x2 < width - 40) {
              const hiLabel = `${isNearPdh ? `PDH ${fmt(prevPdh)}  ` : ""}KZ High ${fmt(sessHigh)}`;
              ctx.fillStyle = isNearPdh ? "#F43F5E" : sess.color;
              ctx.font = "bold 9px 'IBM Plex Mono', monospace";
              ctx.textAlign = "left";
              ctx.textBaseline = "bottom";
              ctx.fillText(hiLabel, x2 + 5, yTop - 3);
            }

            ctx.beginPath();
            ctx.strokeStyle = sess.borderColor;
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 3]);
            ctx.moveTo(x2, yBottom);
            ctx.lineTo(lineEndX, yBottom);
            ctx.stroke();

            if (x2 < width - 40) {
              const loLabel = `${isNearPdl ? `PDL ${fmt(prevPdl)}  ` : ""}KZ Low ${fmt(sessLow)}`;
              ctx.fillStyle = sess.color;
              ctx.font = "bold 9px 'IBM Plex Mono', monospace";
              ctx.textAlign = "left";
              ctx.textBaseline = "top";
              ctx.fillText(loLabel, x2 + 5, yBottom + 3);
            }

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
                  ctx.fillText(`PDM ${fmt(prevPdm)}`, x2 + 5, yPdm + 3);
                }
              }
            }
          }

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
                ctx.fillStyle = "#FF0055";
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
                ctx.fillStyle = "#00FF66";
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
        attributionLogo: false,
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
        minimumWidth: 82,
        scaleMargins: { top: 0.12, bottom: 0.18 },
      },
      timeScale: {
        borderColor: "rgba(255,255,255,0.08)",
        visible: showTimeScale,
        timeVisible: true,
        secondsVisible: false,
      },
    });

    chartRef.current = chart;

    if (apiRef) {
      apiRef.current = {
        reset: () => {
          chart.timeScale().resetTimeScale();
          chart.timeScale().fitContent();
          setTimeout(() => redrawRef.current?.(), 50);
        },
        scrollToLatest: () => {
          chart.timeScale().scrollToRealTime();
          setTimeout(() => redrawRef.current?.(), 50);
        },
        setVisibleBars: (count) => {
          const total = stateRef.current?.data?.candles?.length || 0;
          if (total === 0) return;
          if (!count || count >= total) {
            chart.timeScale().fitContent();
          } else {
            chart.timeScale().setVisibleLogicalRange({
              from: Math.max(0, total - count),
              to: total + 3,
            });
          }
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

    if (syncRef?.current) {
      syncRef.current.onMainRedraw = () => redrawRef.current?.();
    }

    const handleMainRangeChange = (range) => {
      redrawRef.current?.();
      if (!range || !syncRef?.current) return;
      if (syncRef.current.isSyncingRange) return;
      syncRef.current.isSyncingRange = true;
      syncRef.current.lastRange = range;
      try {
        syncRef.current.panes.forEach((pane, id) => {
          if (id !== "main" && pane.chart) {
            try {
              pane.chart.timeScale().setVisibleLogicalRange(range);
            } catch (_) {}
          }
        });
      } finally {
        syncRef.current.isSyncingRange = false;
      }
    };

    const handleMainCrosshairMove = (param) => {
      if (!syncRef?.current) return;
      if (syncRef.current.isSyncingCrosshair) return;
      syncRef.current.isSyncingCrosshair = true;
      try {
        const t = param?.time ?? null;
        if (onCrosshairMoveGlobal) onCrosshairMoveGlobal(t);
        syncRef.current.panes.forEach((pane, id) => {
          if (id !== "main" && pane.chart && pane.series) {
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

    chart.timeScale().subscribeVisibleLogicalRangeChange(handleMainRangeChange);
    chart.subscribeCrosshairMove(handleMainCrosshairMove);

    const ro = new ResizeObserver(() => {
      if (el.clientWidth > 0 && el.clientHeight > 0) {
        chart.applyOptions({ width: el.clientWidth, height: el.clientHeight });
        redrawRef.current?.();
      }
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.timeScale().unsubscribeVisibleLogicalRangeChange(handleMainRangeChange);
      chart.unsubscribeCrosshairMove(handleMainCrosshairMove);
      if (syncRef?.current) {
        syncRef.current.panes.delete("main");
        syncRef.current.onMainRedraw = null;
      }
      chart.remove();
      chartRef.current = null;
      candleRef.current = null;
      volSeriesRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update bottom timeScale visibility when sub-panes toggle
  useEffect(() => {
    if (chartRef.current) {
      chartRef.current.applyOptions({
        timeScale: { visible: showTimeScale },
      });
    }
  }, [showTimeScale]);

  // Apply Scale Mode (Normal / Logarithmic / Percentage) & AutoScale
  useEffect(() => {
    if (!chartRef.current) return;
    const mode =
      scaleMode === "log"
        ? PriceScaleMode.Logarithmic
        : scaleMode === "pct"
        ? PriceScaleMode.Percentage
        : PriceScaleMode.Normal;
    chartRef.current.priceScale("right").applyOptions({
      mode,
      autoScale,
    });
  }, [scaleMode, autoScale]);

  // ==========================================
  // Sync Primary Series, Chart Type, Volume & Indicators
  // ==========================================
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !data || !data.candles || data.candles.length === 0) return;

    try {
      const priceFormat = {
        type: "price",
        precision: priceDec,
        minMove: Number((1 / Math.pow(10, priceDec)).toFixed(priceDec)),
      };

      // Recreate primary series if chartType changed (or not created yet)
      if (chartTypeRef.current !== chartType || !candleRef.current) {
        if (candleRef.current) {
          linesRef.current = [];
          try {
            chart.removeSeries(candleRef.current);
          } catch (_) {}
          candleRef.current = null;
        }

        let primarySeries;
        if (chartType === "hollow") {
          primarySeries = chart.addCandlestickSeries({
            upColor: "transparent",
            downColor: "#F43F5E",
            borderUpColor: "#10B981",
            borderDownColor: "#F43F5E",
            wickUpColor: "#10B981",
            wickDownColor: "#F43F5E",
            priceFormat,
          });
        } else if (chartType === "bars") {
          primarySeries = chart.addBarSeries({
            upColor: "#10B981",
            downColor: "#F43F5E",
            thinBars: false,
            priceFormat,
          });
        } else if (chartType === "line") {
          primarySeries = chart.addLineSeries({
            color: "#F59E0B",
            lineWidth: 2,
            priceFormat,
          });
        } else if (chartType === "area") {
          primarySeries = chart.addAreaSeries({
            lineColor: "#F59E0B",
            topColor: "rgba(245, 158, 11, 0.34)",
            bottomColor: "rgba(245, 158, 11, 0.02)",
            lineWidth: 2,
            priceFormat,
          });
        } else if (chartType === "baseline") {
          const midIdx = Math.max(0, data.candles.length - 35);
          const baseP = data.candles[midIdx]?.open ?? data.candles[0].close;
          primarySeries = chart.addBaselineSeries({
            baseValue: { type: "price", price: baseP },
            topLineColor: "#10B981",
            topFillColor1: "rgba(16, 185, 129, 0.28)",
            topFillColor2: "rgba(16, 185, 129, 0.02)",
            bottomLineColor: "#F43F5E",
            bottomFillColor1: "rgba(244, 63, 94, 0.02)",
            bottomFillColor2: "rgba(244, 63, 94, 0.28)",
            lineWidth: 2,
            priceFormat,
          });
        } else {
          // candles or heikin
          primarySeries = chart.addCandlestickSeries({
            upColor: "#10B981",
            downColor: "#F43F5E",
            wickUpColor: "rgba(16,185,129,0.7)",
            wickDownColor: "rgba(244,63,94,0.7)",
            borderVisible: false,
            priceFormat,
          });
        }

        candleRef.current = primarySeries;
        chartTypeRef.current = chartType;
      } else {
        candleRef.current.applyOptions({ priceFormat });
      }

      const cs = candleRef.current;

      // Register in syncRef
      const cMap = new Map();
      const fullMap = new Map();
      data.candles.forEach((c) => {
        cMap.set(c.time, c.close);
        fullMap.set(c.time, c);
      });
      candleCloseMapRef.current = cMap;
      candleByTimeRef.current = fullMap;

      if (syncRef?.current) {
        syncRef.current.panes.set("main", {
          chart,
          series: cs,
          getValueAtTime: (t) => candleCloseMapRef.current.get(t),
        });
      }

      // 1. Primary series data formatting
      const sourceCandles =
        chartType === "heikin" ? calculateHeikinAshi(data.candles) : data.candles;

      if (chartType === "line" || chartType === "area" || chartType === "baseline") {
        cs.setData(sourceCandles.map((c) => ({ time: c.time, value: c.close })));
      } else {
        const formatted = sourceCandles.map((c) => {
          const item = {
            time: c.time,
            open: c.open,
            high: c.high,
            low: c.low,
            close: c.close,
          };
          if (indConfig.showBrcBars && chartType !== "bars") {
            const isBrc = c.brc && c.brc.includes("BRC");
            if (isBrc) {
              if (c.brc.includes("Bullish")) {
                item.color = "#00FF66";
                item.wickColor = "#00FF66";
                item.borderColor = "#00FF66";
              } else if (c.brc.includes("Bearish")) {
                item.color = "#FF0055";
                item.wickColor = "#FF0055";
                item.borderColor = "#FF0055";
              } else {
                item.color = "#FFD700";
                item.wickColor = "#FFD700";
                item.borderColor = "#FFD700";
              }
            } else if (chartType !== "hollow") {
              const isUp = c.close >= c.open;
              item.color = isUp ? "rgba(16,185,129,0.4)" : "rgba(244,63,94,0.4)";
              item.wickColor = isUp ? "rgba(16,185,129,0.3)" : "rgba(244,63,94,0.3)";
            }
          }
          return item;
        });
        cs.setData(formatted);
      }

      // 2. Volume Histogram
      if (indConfig.showVolume) {
        if (!volSeriesRef.current) {
          volSeriesRef.current = chart.addHistogramSeries({
            priceFormat: { type: "volume" },
            priceScaleId: "volume",
            lastValueVisible: false,
            priceLineVisible: false,
          });
          chart.priceScale("volume").applyOptions({
            scaleMargins: { top: 0.82, bottom: 0 },
          });
        }
        const volData = data.candles.map((c) => {
          const v = c.volume && c.volume > 0 ? c.volume : Math.abs(c.high - c.low);
          return {
            time: c.time,
            value: v,
            color:
              c.close >= c.open
                ? "rgba(16, 185, 129, 0.28)"
                : "rgba(244, 63, 94, 0.28)",
          };
        });
        volSeriesRef.current.setData(volData);
      } else if (volSeriesRef.current) {
        try {
          chart.removeSeries(volSeriesRef.current);
        } catch (_) {}
        volSeriesRef.current = null;
      }

      // 3. Markers for Sweeps and BRC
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

      // 4. Clear & re-add overlay indicators
      Object.values(indSeriesRef.current).forEach((s) => {
        try {
          chart.removeSeries(s);
        } catch (_) {}
      });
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

      if (indConfig.showEma9 && data.ema9) addLine("ema9", data.ema9, "#06B6D4", 1.5);
      if (indConfig.showEma21 && data.ema21) addLine("ema21", data.ema21, "#F59E0B", 1.5);
      if (indConfig.showEma58 && data.ema58) addLine("ema58", data.ema58, "#A855F7", 1.5);
      if (indConfig.showSma50 && data.sma50) addLine("sma50", data.sma50, "#34D399", 1.5);
      if (indConfig.showSma200 && data.sma200) addLine("sma200", data.sma200, "#FB923C", 1.75);
      if (indConfig.showVwap && data.vwapSeries) addLine("vwap", data.vwapSeries, "#F472B6", 1.5, LineStyle.Dashed);

      if (indConfig.showBb25 && data.bb) {
        addLine("bb_basis", data.bb.basis, "rgba(148,163,184,0.6)", 1, LineStyle.Dashed);
        addLine("bb_u25", data.bb.u25, "rgba(56,189,248,0.75)", 1);
        addLine("bb_l25", data.bb.l25, "rgba(56,189,248,0.75)", 1);
      }
      if (indConfig.showBb30 && data.bb) {
        addLine("bb_u30", data.bb.u30, "rgba(37,99,235,0.7)", 1, LineStyle.Dotted);
        addLine("bb_l30", data.bb.l30, "rgba(37,99,235,0.7)", 1, LineStyle.Dotted);
      }

      // 5. Classic & Fibonacci Pivots Price Lines
      linesRef.current.forEach((l) => {
        try {
          cs.removePriceLine(l);
        } catch (_) {}
      });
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

      // Reset visible range only when switching symbol/timeframe (not when toggling an indicator!)
      const symTfKey = `${data.symbol}|${data.timeframe}|${data.isReplay ? "replay" : data.candles.length}`;
      if (lastSymbolTfRef.current !== `${data.symbol}|${data.timeframe}`) {
        lastSymbolTfRef.current = `${data.symbol}|${data.timeframe}`;
        if (data.candles.length >= 958 && data.symbol === "NIFTY 50") {
          chart.timeScale().setVisibleLogicalRange({ from: 915, to: 965 });
        } else if (data.candles.length > 40) {
          const total = data.candles.length;
          chart.timeScale().setVisibleLogicalRange({ from: total - 60, to: total + 4 });
        } else {
          chart.timeScale().fitContent();
        }
      } else if (data.isReplay && symTfKey) {
        const total = data.candles.length;
        const rng = chart.timeScale().getVisibleLogicalRange();
        if (rng && rng.to < total) {
          chart.timeScale().setVisibleLogicalRange({ from: rng.from + 1, to: total + 3 });
        }
      }

      setTimeout(redrawCanvas, 40);
    } catch (err) {
      console.error("LiquidityChart update error:", err);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, showBSL, showSSL, showSweeps, selectedZone, indConfig, chartType, priceDec]);

  useEffect(() => {
    if (selectedDrawingId && !drawings.some((d) => d.id === selectedDrawingId)) {
      setSelectedDrawingId(null);
      setQuickMenu(null);
    }
    redrawRef.current?.();
  }, [drawings, selectedDrawingId, hideDrawings]);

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
  // Mouse & Touch Handlers (Drawings + Drag Edit + Replay)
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

  const getXCoordHelper = (logical) => {
    const chart = chartRef.current;
    if (!chart || logical == null) return null;
    const timeScale = chart.timeScale();
    const direct = timeScale.logicalToCoordinate(logical);
    if (direct !== null) return direct;
    const logicalRange = timeScale.getVisibleLogicalRange();
    const width = canvasRef.current?.clientWidth || 800;
    if (logicalRange && logicalRange.to !== logicalRange.from) {
      const barW = width / (logicalRange.to - logicalRange.from);
      return (logical - logicalRange.from) * barW;
    }
    return null;
  };

  const findDrawingAt = (x, y) => {
    if (hideDrawings) return null;
    const chart = chartRef.current;
    const cs = candleRef.current;
    const currentDrawings = drawingsRef.current || drawings || [];
    if (!chart || !cs || currentDrawings.length === 0) return null;
    const width = canvasRef.current?.clientWidth || 800;

    for (let i = currentDrawings.length - 1; i >= 0; i--) {
      const d = currentDrawings[i];
      if (d.type === "brush") {
        if (d.pts && d.pts.length > 1) {
          for (let j = 1; j < d.pts.length; j++) {
            const x1 = getXCoordHelper(d.pts[j - 1].l);
            const y1 = cs.priceToCoordinate(d.pts[j - 1].p);
            const x2 = getXCoordHelper(d.pts[j].l);
            const y2 = cs.priceToCoordinate(d.pts[j].p);
            if (x1 != null && y1 != null && x2 != null && y2 != null) {
              if (distToSegment(x, y, x1, y1, x2, y2) <= 14) return d;
            }
          }
        }
        continue;
      }

      const x1 = getXCoordHelper(d.l1);
      const y1 = d.p1 != null ? cs.priceToCoordinate(d.p1) : null;
      const x2 = d.l2 != null ? getXCoordHelper(d.l2) : x1;
      const y2 = d.p2 != null ? cs.priceToCoordinate(d.p2) : y1;

      if (d.type === "hline") {
        if (y1 !== null && Math.abs(y - y1) <= 14) return d;
      } else if (d.type === "vline") {
        if (x1 !== null && Math.abs(x - x1) <= 14) return d;
      } else if (d.type === "text") {
        if (x1 !== null && y1 !== null && x >= x1 - 12 && x <= x1 + 90 && y >= y1 - 20 && y <= y1 + 12) return d;
      } else if (d.type === "trend" || d.type === "channel") {
        if (x1 !== null && y1 !== null && x2 !== null && y2 !== null) {
          if (distToSegment(x, y, x1, y1, x2, y2) <= 16) return d;
          const midX = (x1 + x2) / 2;
          const midY = (y1 + y2) / 2 - 8;
          if (Math.hypot(x - midX, y - midY) <= 22) return d;
        }
      } else if (d.type === "ray") {
        if (x1 !== null && y1 !== null && x2 !== null && y2 !== null) {
          if (distToRay(x, y, x1, y1, x2, y2) <= 16) return d;
        }
      } else if (d.type === "rect" || d.type === "pivbox" || d.type === "long_pos" || d.type === "short_pos") {
        if (x1 !== null && y1 !== null && x2 !== null && y2 !== null) {
          const minX = Math.min(x1, x2) - 12;
          const maxX = Math.max(x1, x2, minX + 70) + 12;
          const minY = Math.min(y1, y2) - 30;
          const maxY = Math.max(y1, y2) + 30;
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
            for (const r of [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1.0]) {
              const lvlP = d.p1 < d.p2 ? lowP + r * rangeP : highP - r * rangeP;
              const yL = cs.priceToCoordinate(lvlP);
              if (yL !== null && Math.abs(y - yL) <= 12) return d;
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
          if (distToSegment(x, y, x1, y1, x2, y2) <= 16) return d;
        }
      }
    }
    return null;
  };

  const handleDeleteDrawing = useCallback(
    (drawingId) => {
      if (!drawingId) return;
      if (selectedDrawingId === drawingId) setSelectedDrawingId(null);
      setQuickMenu(null);
      setContextMenu(null);
      if (onDeleteDrawing) onDeleteDrawing(drawingId);
      drawingsRef.current = (drawingsRef.current || []).filter((d) => d.id !== drawingId);
      redrawCanvas();
    },
    [selectedDrawingId, onDeleteDrawing, redrawCanvas]
  );

  const handleComeBack = () => {
    anchorRef.current = null;
    isDrawingRef.current = false;
    dragEditRef.current = null;
    setCurrentDrawing(null);
    currentDrawingRef.current = null;
    setContextMenu(null);
    setQuickMenu(null);
    if (onSelectTool) onSelectTool("cross");
    redrawCanvas();
  };

  const handleContextMenu = (e) => {
    e.preventDefault();
    e.stopPropagation();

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

    const hitDrawing = findDrawingAt(x, y);
    const currentDrawings = drawingsRef.current || drawings || [];
    const targetDrawing =
      hitDrawing || (selectedDrawingId ? currentDrawings.find((d) => d.id === selectedDrawingId) : null);

    if (targetDrawing) setSelectedDrawingId(targetDrawing.id);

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
        if (activeTool !== "cross" && onSelectTool) onSelectTool("cross");
        redrawCanvas();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedDrawingId) {
        const tag = document.activeElement?.tagName?.toLowerCase();
        if (tag !== "input" && tag !== "textarea") {
          handleDeleteDrawing(selectedDrawingId);
        }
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
    if (activeTool !== "cross" || dragEditRef.current) return;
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

    const chart = chartRef.current;
    const cs = candleRef.current;
    if (!chart || !cs) return;

    // Bar Replay Pick Mode
    if (isPickingReplay && onReplayPickBar) {
      const rawL = chart.timeScale().coordinateToLogical(x);
      if (rawL != null) {
        onReplayPickBar(Math.max(10, Math.round(rawL)));
      }
      return;
    }

    // Crosshair Mode: select or drag-edit existing drawings
    if (activeTool === "cross") {
      const clickedDrawing = findDrawingAt(x, y);
      if (clickedDrawing) {
        setSelectedDrawingId(clickedDrawing.id);
        setQuickMenu({ x, y, drawing: clickedDrawing });

        if (!lockDrawings) {
          const rawP = cs.coordinateToPrice(y);
          const rawL = chart.timeScale().coordinateToLogical(x);
          if (rawP != null && rawL != null) {
            const x1 = getXCoordHelper(clickedDrawing.l1);
            const y1 = clickedDrawing.p1 != null ? cs.priceToCoordinate(clickedDrawing.p1) : null;
            const x2 = clickedDrawing.l2 != null ? getXCoordHelper(clickedDrawing.l2) : null;
            const y2 = clickedDrawing.p2 != null ? cs.priceToCoordinate(clickedDrawing.p2) : null;

            let mode = "move";
            if (x1 != null && y1 != null && Math.hypot(x - x1, y - y1) <= 12 && clickedDrawing.type !== "hline" && clickedDrawing.type !== "vline") {
              mode = "p1";
            } else if (x2 != null && y2 != null && Math.hypot(x - x2, y - y2) <= 12 && clickedDrawing.type !== "hline" && clickedDrawing.type !== "vline" && clickedDrawing.type !== "text") {
              mode = "p2";
            }

            dragEditRef.current = {
              id: clickedDrawing.id,
              mode,
              startL: rawL,
              startP: rawP,
              startX: x,
              startY: y,
              moved: false,
              orig: JSON.parse(JSON.stringify(clickedDrawing)),
            };
            chart.applyOptions({ handleScroll: false, handleScale: false });
          }
        }
        setTimeout(redrawCanvas, 20);
      } else if (selectedDrawingId) {
        setSelectedDrawingId(null);
        setQuickMenu(null);
        setTimeout(redrawCanvas, 20);
      }
      return;
    }

    const rawP = cs.coordinateToPrice(y);
    const rawL = chart.timeScale().coordinateToLogical(x);
    if (rawP == null || rawL == null) return;
    const { price, logical } = snapPriceAndLogical(rawP, rawL);

    // Single-click tools: hline, vline, text
    if (activeTool === "hline" || activeTool === "vline" || activeTool === "text") {
      let label;
      if (activeTool === "text") {
        label = window.prompt("Enter chart note text:", "Key Level");
        if (!label || !label.trim()) return;
      }
      const item = {
        id: `${activeTool}-${Date.now()}`,
        type: activeTool,
        l1: logical,
        p1: price,
        label: label?.trim(),
        color: activeTool === "vline" ? "#06B6D4" : activeTool === "text" ? "#E2E8F0" : "#F59E0B",
      };
      const nextDrawings = [...(drawingsRef.current || drawings || []), item];
      drawingsRef.current = nextDrawings;
      if (onUpdateDrawings) onUpdateDrawings(nextDrawings);
      redrawCanvas();
      return;
    }

    // Brush tool
    if (activeTool === "brush") {
      isDrawingRef.current = true;
      anchorRef.current = { tool: "brush", startX: x, startY: y };
      const initial = {
        id: `brush-${Date.now()}`,
        type: "brush",
        pts: [{ l: logical, p: price }],
        color: "#38BDF8",
        lineWidth: 2,
      };
      currentDrawingRef.current = initial;
      setCurrentDrawing(initial);
      redrawCanvas();
      return;
    }

    const defaultColor =
      activeTool === "pivbox"
        ? "#06B6D4"
        : activeTool === "ray" || activeTool === "channel"
        ? "#A855F7"
        : activeTool === "long_pos"
        ? "#10B981"
        : activeTool === "short_pos"
        ? "#F43F5E"
        : "#F59E0B";

    // Two-point tools
    if (!anchorRef.current) {
      isDrawingRef.current = true;
      anchorRef.current = { logical, price, startX: x, startY: y, tool: activeTool };
      const initial = {
        type: activeTool,
        l1: logical,
        p1: price,
        l2: logical,
        p2: price,
        color: defaultColor,
      };
      currentDrawingRef.current = initial;
      setCurrentDrawing(initial);
      redrawCanvas();
    } else {
      const finished = {
        id: `${activeTool}-${Date.now()}`,
        type: anchorRef.current.tool || activeTool,
        l1: anchorRef.current.logical,
        p1: anchorRef.current.price,
        l2: logical,
        p2: price,
        color: defaultColor,
      };
      isDrawingRef.current = false;
      anchorRef.current = null;
      currentDrawingRef.current = null;
      setCurrentDrawing(null);

      const nextDrawings = [...(drawingsRef.current || drawings || []), finished];
      drawingsRef.current = nextDrawings;
      if (onUpdateDrawings) onUpdateDrawings(nextDrawings);
      if (finished.type === "pivbox" && onSelectRegionPivots) onSelectRegionPivots(finished);
      redrawCanvas();
    }
  };

  const handleMouseMove = (e) => {
    const chart = chartRef.current;
    const cs = candleRef.current;
    if (!chart || !cs) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // 1. Handle Drag-Edit of existing drawing in Crosshair mode
    if (dragEditRef.current) {
      const de = dragEditRef.current;
      const rawP = cs.coordinateToPrice(y);
      const rawL = chart.timeScale().coordinateToLogical(x);
      if (rawP == null || rawL == null) return;
      const { price, logical } = snapPriceAndLogical(rawP, rawL);

      if (Math.hypot(x - de.startX, y - de.startY) > 4) {
        de.moved = true;
        setQuickMenu(null);
      }
      if (!de.moved) return;

      const dl = rawL - de.startL;
      const dp = rawP - de.startP;
      const o = de.orig;
      let updated = { ...o };

      if (de.mode === "p1") {
        updated.l1 = logical;
        updated.p1 = price;
      } else if (de.mode === "p2") {
        updated.l2 = logical;
        updated.p2 = price;
      } else if (o.type === "brush" && o.pts) {
        updated.pts = o.pts.map((pt) => ({ l: pt.l + dl, p: pt.p + dp }));
      } else {
        if (o.l1 != null) updated.l1 = o.l1 + dl;
        if (o.p1 != null) updated.p1 = o.p1 + dp;
        if (o.l2 != null) updated.l2 = o.l2 + dl;
        if (o.p2 != null) updated.p2 = o.p2 + dp;
      }

      drawingsRef.current = (drawingsRef.current || []).map((item) =>
        item.id === de.id ? updated : item
      );
      redrawCanvas();
      return;
    }

    // 2. Handle active new drawing preview
    if (!isDrawingRef.current || !anchorRef.current) return;

    const rawP = cs.coordinateToPrice(y);
    const rawL = chart.timeScale().coordinateToLogical(x);
    if (rawP == null || rawL == null) return;
    const { price, logical } = snapPriceAndLogical(rawP, rawL);

    if (anchorRef.current.tool === "brush" && currentDrawingRef.current) {
      const updated = {
        ...currentDrawingRef.current,
        pts: [...currentDrawingRef.current.pts, { l: logical, p: price }],
      };
      currentDrawingRef.current = updated;
      setCurrentDrawing(updated);
      redrawCanvas();
      return;
    }

    const defaultColor =
      activeTool === "pivbox"
        ? "#06B6D4"
        : activeTool === "ray" || activeTool === "channel"
        ? "#A855F7"
        : activeTool === "long_pos"
        ? "#10B981"
        : activeTool === "short_pos"
        ? "#F43F5E"
        : "#F59E0B";

    const updated = {
      type: anchorRef.current.tool || activeTool,
      l1: anchorRef.current.logical,
      p1: anchorRef.current.price,
      l2: logical,
      p2: price,
      color: defaultColor,
    };
    currentDrawingRef.current = updated;
    setCurrentDrawing(updated);
    redrawCanvas();
  };

  const handleMouseUp = (e) => {
    if (e.button !== 0) return;

    // Finish drag-edit in cross mode
    if (dragEditRef.current) {
      const de = dragEditRef.current;
      dragEditRef.current = null;
      chartRef.current?.applyOptions({ handleScroll: true, handleScale: true });
      if (de.moved && onUpdateDrawings) {
        onUpdateDrawings([...(drawingsRef.current || [])]);
      }
      redrawCanvas();
      return;
    }

    if (!isDrawingRef.current || !anchorRef.current) return;

    // Finish Brush stroke
    if (anchorRef.current.tool === "brush" && currentDrawingRef.current) {
      const finished = currentDrawingRef.current;
      isDrawingRef.current = false;
      anchorRef.current = null;
      currentDrawingRef.current = null;
      setCurrentDrawing(null);
      if (finished.pts.length >= 2) {
        const nextDrawings = [...(drawingsRef.current || drawings || []), finished];
        drawingsRef.current = nextDrawings;
        if (onUpdateDrawings) onUpdateDrawings(nextDrawings);
      }
      redrawCanvas();
      return;
    }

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

      const defaultColor =
        activeTool === "pivbox"
          ? "#06B6D4"
          : activeTool === "ray" || activeTool === "channel"
          ? "#A855F7"
          : activeTool === "long_pos"
          ? "#10B981"
          : activeTool === "short_pos"
          ? "#F43F5E"
          : "#F59E0B";

      const finished = {
        id: `${activeTool}-${Date.now()}`,
        type: anchorRef.current.tool || activeTool,
        l1: anchorRef.current.logical,
        p1: anchorRef.current.price,
        l2: logical,
        p2: price,
        color: defaultColor,
      };
      isDrawingRef.current = false;
      anchorRef.current = null;
      currentDrawingRef.current = null;
      setCurrentDrawing(null);

      const nextDrawings = [...(drawingsRef.current || drawings || []), finished];
      drawingsRef.current = nextDrawings;
      if (onUpdateDrawings) onUpdateDrawings(nextDrawings);
      if (finished.type === "pivbox" && onSelectRegionPivots) onSelectRegionPivots(finished);
      redrawCanvas();
    }
  };

  // Compute live TradingView OHLCV status bar from hovered candle or last candle
  const lastBar = data?.candles && data.candles.length > 0 ? data.candles[data.candles.length - 1] : null;
  const activeBar =
    hoverTime != null && candleByTimeRef.current.has(hoverTime)
      ? candleByTimeRef.current.get(hoverTime)
      : lastBar;

  const activeDelta = activeBar ? activeBar.close - activeBar.open : 0;
  const activeDeltaPct = activeBar && activeBar.open ? (activeDelta / activeBar.open) * 100 : 0;
  const isBarBull = activeDelta >= 0;

  return (
    <div
      className="relative h-full w-full select-none"
      data-testid="liquidity-chart-container"
      onMouseMove={handleContainerMouseMove}
      onDoubleClick={handleDoubleClick}
      onTouchStart={handleTouchStart}
      onContextMenu={handleContextMenu}
    >
      {/* TradingView Top-Left Live OHLCV + Indicator Status Bar */}
      <div className="pointer-events-none absolute top-2 left-2 z-20 flex flex-col gap-1 max-w-[calc(100%-96px)]">
        {activeBar && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 rounded-md border border-white/[0.06] bg-[#070A10]/80 px-2 py-0.5 font-mono text-[10.5px] backdrop-blur-sm">
            <span className="font-semibold text-white">{data?.symbol}</span>
            <span className="text-slate-500">· {data?.timeframe}</span>
            <span>
              <span className="text-slate-500">O</span>{" "}
              <span className={isBarBull ? "text-emerald-400" : "text-rose-400"}>
                {Number(activeBar.open).toFixed(priceDec)}
              </span>
            </span>
            <span>
              <span className="text-slate-500">H</span>{" "}
              <span className={isBarBull ? "text-emerald-400" : "text-rose-400"}>
                {Number(activeBar.high).toFixed(priceDec)}
              </span>
            </span>
            <span>
              <span className="text-slate-500">L</span>{" "}
              <span className={isBarBull ? "text-emerald-400" : "text-rose-400"}>
                {Number(activeBar.low).toFixed(priceDec)}
              </span>
            </span>
            <span>
              <span className="text-slate-500">C</span>{" "}
              <span className={isBarBull ? "text-emerald-400" : "text-rose-400"}>
                {Number(activeBar.close).toFixed(priceDec)}
              </span>
            </span>
            <span className={isBarBull ? "text-emerald-400 font-semibold" : "text-rose-400 font-semibold"}>
              {activeDelta >= 0 ? "+" : ""}
              {activeDelta.toFixed(priceDec)} ({activeDeltaPct >= 0 ? "+" : ""}
              {activeDeltaPct.toFixed(2)}%)
            </span>
            {activeBar.volume > 0 && (
              <span className="text-slate-400">
                Vol {Number(activeBar.volume).toLocaleString(undefined, { maximumFractionDigits: 1 })}
              </span>
            )}
          </div>
        )}

        <IndicatorLegendOverlay
          indConfig={indConfig}
          onDeleteIndicator={onDeleteIndicator}
          onToggleIndicator={onToggleIndicator}
          onOpenSettings={onOpenIndicatorSettings}
          onClearAllIndicators={onClearAllIndicators}
          lastBar={activeBar}
          data={data}
        />
      </div>

      {/* Bar Replay Pick Bar Instruction Banner */}
      {isPickingReplay && (
        <div className="pointer-events-none absolute top-12 left-1/2 -translate-x-1/2 z-30 rounded-full border border-cyan-500/50 bg-cyan-950/90 px-4 py-1 font-mono text-[11px] text-cyan-200 shadow-xl backdrop-blur-md">
          Click any candle on the chart to start Bar Replay from there
        </div>
      )}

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
            onClick={() => handleDeleteDrawing(quickMenu.drawing.id)}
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
            top: Math.max(10, Math.min((canvasRef.current?.clientHeight || 400) - 160, contextMenu.y)),
          }}
          className="z-50 flex flex-col gap-0.5 min-w-[175px] rounded-xl border border-white/20 bg-[#090D14]/98 p-1.5 shadow-2xl backdrop-blur-md animate-in fade-in zoom-in-95 duration-100 font-mono select-none"
        >
          {contextMenu.drawing && (
            <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 border-b border-white/[0.08] mb-1 flex items-center justify-between">
              <span>{TOOL_NAMES[contextMenu.drawing.type] || contextMenu.drawing.type.toUpperCase()}</span>
              {contextMenu.drawing.p1 != null && (
                <span className="text-[9px] text-amber-400 font-normal">
                  {Number(contextMenu.drawing.p1).toFixed(priceDec)}
                </span>
              )}
            </div>
          )}

          {(contextMenu.drawing || contextMenu.hasDrawings) && (
            <button
              type="button"
              data-testid="ctx-delete-drawing"
              onClick={() => {
                const currentDrawings = drawingsRef.current || drawings || [];
                const idToDelete =
                  contextMenu.drawing?.id ||
                  (currentDrawings.length > 0 ? currentDrawings[currentDrawings.length - 1]?.id : null);
                if (idToDelete) handleDeleteDrawing(idToDelete);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors text-left"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{contextMenu.drawing ? "Delete" : "Delete Drawing"}</span>
              <span className="ml-auto text-[9px] text-rose-400/60 font-sans">Del</span>
            </button>
          )}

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

          <button
            type="button"
            data-testid="ctx-share-snapshot"
            onClick={async () => {
              setContextMenu(null);
              if (apiRef?.current?.takeSnapshot) {
                await apiRef.current.takeSnapshot(data?.symbol || "CHART");
              }
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-emerald-400 hover:bg-emerald-500/15 hover:text-emerald-300 transition-colors text-left"
          >
            <Camera className="h-3.5 w-3.5 text-emerald-400" />
            <span>Share / Snapshot</span>
          </button>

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
          isPickingReplay
            ? "cursor-pointer pointer-events-auto"
            : activeTool !== "cross"
            ? "cursor-crosshair pointer-events-auto"
            : hoveredDrawing || dragEditRef.current
            ? "cursor-pointer pointer-events-auto"
            : "pointer-events-none"
        }`}
      />
    </div>
  );
};
