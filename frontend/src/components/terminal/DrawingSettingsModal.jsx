import React, { useState, useEffect } from "react";
import {
  X,
  Trash2,
  Copy,
  Check,
  Settings2,
  TrendingUp,
  Minus,
  ArrowRight,
  SplitSquareVertical,
  Square,
  BarChart2,
  Maximize2,
  Crosshair,
} from "lucide-react";

const TOOL_ICONS = {
  trend: TrendingUp,
  hline: Minus,
  vline: SplitSquareVertical,
  ray: ArrowRight,
  rect: Square,
  fib: BarChart2,
  pivbox: Maximize2,
  measure: Crosshair,
};

const TOOL_NAMES = {
  trend: "Trendline",
  hline: "Horizontal Line",
  vline: "Vertical Line",
  ray: "Ray Line",
  rect: "Price Zone Box",
  fib: "Fibonacci Retracement",
  pivbox: "Region Pivots Box",
  measure: "Measurement Ruler",
};

const COLOR_SWATCHES = [
  "#F59E0B", // Amber
  "#06B6D4", // Cyan
  "#A855F7", // Purple
  "#10B981", // Emerald
  "#F43F5E", // Rose
  "#38BDF8", // Sky
  "#E2E8F0", // Slate Light
  "#FFFFFF", // White
];

export const DrawingSettingsModal = ({
  drawing,
  isOpen,
  onClose,
  onSave,
  onDelete,
  onClone,
}) => {
  const [p1, setP1] = useState(0);
  const [p2, setP2] = useState(0);
  const [color, setColor] = useState("#F59E0B");
  const [lineWidth, setLineWidth] = useState(2);
  const [lineStyle, setLineStyle] = useState("solid");
  const [opacity, setOpacity] = useState(0.15);
  const [label, setLabel] = useState("");

  useEffect(() => {
    if (drawing) {
      setP1(drawing.p1 != null ? Number(drawing.p1.toFixed(2)) : 0);
      setP2(drawing.p2 != null ? Number(drawing.p2.toFixed(2)) : 0);
      setColor(drawing.color || "#F59E0B");
      setLineWidth(drawing.lineWidth || 2);
      setLineStyle(drawing.lineStyle || "solid");
      setOpacity(drawing.opacity != null ? drawing.opacity : 0.15);
      setLabel(drawing.label || "");
    }
  }, [drawing]);

  if (!isOpen || !drawing) return null;

  const Icon = TOOL_ICONS[drawing.type] || TrendingUp;
  const toolName = TOOL_NAMES[drawing.type] || "Drawing";
  const hasP2 = ["trend", "ray", "rect", "fib", "pivbox", "measure"].includes(drawing.type);
  const hasOpacity = ["rect", "pivbox", "fib"].includes(drawing.type);

  const handleApply = () => {
    onSave({
      ...drawing,
      p1: Number(p1),
      p2: hasP2 ? Number(p2) : drawing.p2,
      color,
      lineWidth: Number(lineWidth),
      lineStyle,
      opacity: Number(opacity),
      label,
    });
    onClose();
  };

  const handleDelete = () => {
    onDelete(drawing.id);
    onClose();
  };

  const handleClone = () => {
    if (onClone) {
      onClone(drawing);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md animate-in fade-in duration-150"
      data-testid="drawing-settings-modal"
    >
      <div className="relative flex max-h-[90vh] w-full max-w-md flex-col rounded-2xl border border-white/10 bg-[#0A0E17] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5 bg-[#080B12]">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-lg border"
              style={{
                backgroundColor: `${color}1A`,
                borderColor: `${color}4D`,
                color: color,
              }}
            >
              <Icon className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-white flex items-center gap-1.5">
                {toolName} <span className="font-mono text-[10px] text-slate-500 font-normal">Settings</span>
              </h3>
              <p className="font-mono text-[10px] text-slate-400">
                Double-tap / double-click to configure drawing
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Price Coordinates */}
          <div className="rounded-xl border border-white/[0.08] bg-[#0E131F]/80 p-3.5 space-y-3">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-400">
              Coordinates & Levels
            </div>

            <div className="space-y-2">
              <div>
                <label className="block font-mono text-[10px] text-slate-400 mb-1">
                  Point 1 Price
                </label>
                <input
                  type="number"
                  step="0.05"
                  value={p1}
                  onChange={(e) => setP1(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-black/60 px-3 py-1.5 font-mono text-xs text-white focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
              </div>

              {hasP2 && (
                <div>
                  <label className="block font-mono text-[10px] text-slate-400 mb-1">
                    Point 2 Price
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={p2}
                    onChange={(e) => setP2(e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-black/60 px-3 py-1.5 font-mono text-xs text-white focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Style Controls */}
          <div className="rounded-xl border border-white/[0.08] bg-[#0E131F]/80 p-3.5 space-y-3">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
              Style & Appearance
            </div>

            {/* Color Swatches */}
            <div>
              <label className="block font-mono text-[10px] text-slate-400 mb-1.5">
                Color
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => setColor(swatch)}
                    style={{ backgroundColor: swatch }}
                    className={`h-6 w-6 rounded-md border transition-transform ${
                      color === swatch
                        ? "scale-110 border-white ring-2 ring-white/50"
                        : "border-black/40 hover:scale-105"
                    }`}
                  />
                ))}
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-6 w-7 cursor-pointer rounded border border-white/10 bg-transparent p-0"
                />
              </div>
            </div>

            {/* Line Width */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block font-mono text-[10px] text-slate-400 mb-1">
                  Line Width
                </label>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4].map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setLineWidth(w)}
                      className={`flex-1 rounded-md border py-1 font-mono text-[10px] font-medium transition-colors ${
                        lineWidth === w
                          ? "border-amber-500 bg-amber-500/20 text-amber-300"
                          : "border-white/10 bg-black/40 text-slate-400 hover:text-white"
                      }`}
                    >
                      {w}px
                    </button>
                  ))}
                </div>
              </div>

              {/* Line Style */}
              <div>
                <label className="block font-mono text-[10px] text-slate-400 mb-1">
                  Line Style
                </label>
                <select
                  value={lineStyle}
                  onChange={(e) => setLineStyle(e.target.value)}
                  className="w-full rounded-md border border-white/10 bg-black/60 px-2 py-1 font-mono text-[10px] text-white focus:border-amber-500 focus:outline-none"
                >
                  <option value="solid">Solid ───</option>
                  <option value="dashed">Dashed ─ ─ ─</option>
                  <option value="dotted">Dotted ·····</option>
                </select>
              </div>
            </div>

            {/* Opacity (if applicable) */}
            {hasOpacity && (
              <div className="pt-1">
                <div className="flex justify-between font-mono text-[10px] text-slate-400 mb-1">
                  <span>Fill Opacity</span>
                  <span>{Math.round(opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="0.5"
                  step="0.05"
                  value={opacity}
                  onChange={(e) => setOpacity(parseFloat(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>
            )}

            {/* Custom Label */}
            <div className="pt-1">
              <label className="block font-mono text-[10px] text-slate-400 mb-1">
                Text / Label (Optional)
              </label>
              <input
                type="text"
                value={label}
                placeholder="e.g. Key Resistance / Target 1"
                onChange={(e) => setLabel(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-black/60 px-3 py-1.5 font-mono text-xs text-white placeholder-slate-600 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/[0.08] px-5 py-3 bg-[#080B12]">
          <button
            type="button"
            onClick={handleDelete}
            data-testid="drawing-delete-btn"
            className="flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 font-mono text-xs font-semibold text-rose-400 transition-colors hover:bg-rose-500/20 hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>

          <div className="flex items-center gap-2">
            {onClone && (
              <button
                type="button"
                onClick={handleClone}
                className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 font-mono text-xs text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                <Copy className="h-3 w-3" /> Clone
              </button>
            )}
            <button
              type="button"
              onClick={handleApply}
              data-testid="drawing-apply-btn"
              className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-1.5 font-mono text-xs font-semibold text-black transition-colors hover:bg-amber-400"
            >
              <Check className="h-3.5 w-3.5" /> Apply
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
