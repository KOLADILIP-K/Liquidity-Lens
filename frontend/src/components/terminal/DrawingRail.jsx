import React from "react";
import {
  Crosshair,
  TrendingUp,
  Minus,
  ArrowRight,
  SplitSquareVertical,
  Square,
  BarChart2,
  Maximize2,
  Magnet,
  Trash2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Camera,
  Ruler,
  PenTool,
  Type,
  ArrowUpRight,
  ArrowDownRight,
  GitCommitHorizontal,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Undo2,
  Redo2,
} from "lucide-react";

export const DRAWING_TOOLS = [
  { id: "cross", label: "Crosshair", icon: Crosshair, tip: "Crosshair & Edit Drawings" },
  { id: "trend", label: "Trendline", icon: TrendingUp, tip: "Trendline: Click 2 points or drag" },
  { id: "ray", label: "Ray Line", icon: ArrowRight, tip: "Ray Line (Extends outward)" },
  { id: "channel", label: "Parallel Channel", icon: GitCommitHorizontal, tip: "Parallel Price Channel" },
  { id: "hline", label: "Horizontal Line", icon: Minus, tip: "Horizontal Price Level" },
  { id: "vline", label: "Vertical Line", icon: SplitSquareVertical, tip: "Vertical Timestamp Marker" },
  { id: "rect", label: "Zone Box", icon: Square, tip: "Price Zone Box / S&R Area" },
  { id: "fib", label: "Fib Retracement", icon: BarChart2, tip: "Fibonacci Retracement (Golden Ratios)" },
  { id: "long_pos", label: "Long Position", icon: ArrowUpRight, tip: "Long R:R Position Tool (Entry / TP / SL)" },
  { id: "short_pos", label: "Short Position", icon: ArrowDownRight, tip: "Short R:R Position Tool (Entry / TP / SL)" },
  { id: "brush", label: "Brush", icon: PenTool, tip: "Freehand Brush Annotation" },
  { id: "text", label: "Text Note", icon: Type, tip: "Text Callout Label" },
  { id: "pivbox", label: "Region Pivots", icon: Maximize2, tip: "Region Pivots: Drag across candles" },
  { id: "measure", label: "Measure", icon: Ruler, tip: "Ruler (Price, %, Bars & Duration)" },
];

export const DrawingRail = ({
  activeTool,
  onSelectTool,
  magnetActive,
  onToggleMagnet,
  lockDrawings = false,
  onToggleLock,
  hideDrawings = false,
  onToggleHide,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onClearDrawings,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onTakeSnapshot,
  drawingCount = 0,
}) => {
  return (
    <div
      className="flex flex-col items-center gap-0.5 rounded-2xl border border-white/[0.08] bg-[#090D14]/95 p-1.5 shadow-2xl backdrop-blur-md"
      data-testid="drawing-rail"
    >
      {DRAWING_TOOLS.map((t) => {
        const Icon = t.icon;
        const isActive = activeTool === t.id;
        return (
          <button
            key={t.id}
            data-testid={`rail-tool-${t.id}`}
            title={t.tip}
            onClick={() => onSelectTool(isActive && t.id !== "cross" ? "cross" : t.id)}
            onContextMenu={(e) => {
              e.preventDefault();
              onSelectTool("cross");
            }}
            aria-pressed={isActive}
            className={`group relative flex h-7 w-7 items-center justify-center rounded-lg font-mono text-xs transition-all duration-150 ${
              isActive
                ? "bg-amber-500/20 text-amber-300 ring-1 ring-inset ring-amber-500/40"
                : "text-slate-400 hover:bg-white/[0.06] hover:text-slate-200"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span className="pointer-events-none absolute left-full ml-2 hidden whitespace-nowrap rounded-lg border border-white/10 bg-[#0F172A] px-2 py-1 text-[10px] uppercase tracking-wider text-slate-200 shadow-xl group-hover:block z-50">
              {t.label}
            </span>
          </button>
        );
      })}

      <div className="my-1 h-[1px] w-5 bg-white/[0.08]" />

      {/* Magnet Snap */}
      <button
        data-testid="rail-magnet"
        title="Magnet Snap (Snaps to Candle OHLC)"
        onClick={onToggleMagnet}
        aria-pressed={magnetActive}
        className={`group relative flex h-7 w-7 items-center justify-center rounded-lg transition-all duration-150 ${
          magnetActive
            ? "bg-cyan-500/20 text-cyan-300 ring-1 ring-inset ring-cyan-500/40"
            : "text-slate-400 hover:bg-white/[0.06] hover:text-slate-200"
        }`}
      >
        <Magnet className="h-3.5 w-3.5" />
        <span className="pointer-events-none absolute left-full ml-2 hidden whitespace-nowrap rounded-lg border border-white/10 bg-[#0F172A] px-2 py-1 text-[10px] uppercase tracking-wider text-slate-200 shadow-xl group-hover:block z-50">
          Magnet: {magnetActive ? "ON" : "OFF"}
        </span>
      </button>

      {/* Lock Drawings */}
      {onToggleLock && (
        <button
          data-testid="rail-lock-drawings"
          title={lockDrawings ? "Unlock All Drawings" : "Lock All Drawings"}
          onClick={onToggleLock}
          aria-pressed={lockDrawings}
          className={`group relative flex h-7 w-7 items-center justify-center rounded-lg transition-all duration-150 ${
            lockDrawings
              ? "bg-amber-500/20 text-amber-300 ring-1 ring-inset ring-amber-500/40"
              : "text-slate-400 hover:bg-white/[0.06] hover:text-slate-200"
          }`}
        >
          {lockDrawings ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
          <span className="pointer-events-none absolute left-full ml-2 hidden whitespace-nowrap rounded-lg border border-white/10 bg-[#0F172A] px-2 py-1 text-[10px] uppercase tracking-wider text-slate-200 shadow-xl group-hover:block z-50">
            {lockDrawings ? "Drawings Locked" : "Lock Drawings"}
          </span>
        </button>
      )}

      {/* Hide/Show Drawings */}
      {onToggleHide && (
        <button
          data-testid="rail-hide-drawings"
          title={hideDrawings ? "Show Drawings" : "Hide All Drawings"}
          onClick={onToggleHide}
          aria-pressed={hideDrawings}
          className={`group relative flex h-7 w-7 items-center justify-center rounded-lg transition-all duration-150 ${
            hideDrawings
              ? "bg-indigo-500/20 text-indigo-300 ring-1 ring-inset ring-indigo-500/40"
              : "text-slate-400 hover:bg-white/[0.06] hover:text-slate-200"
          }`}
        >
          {hideDrawings ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          <span className="pointer-events-none absolute left-full ml-2 hidden whitespace-nowrap rounded-lg border border-white/10 bg-[#0F172A] px-2 py-1 text-[10px] uppercase tracking-wider text-slate-200 shadow-xl group-hover:block z-50">
            {hideDrawings ? "Show Drawings" : "Hide Drawings"}
          </span>
        </button>
      )}

      {/* Undo / Redo */}
      {onUndo && (
        <div className="flex items-center gap-0.5">
          <button
            data-testid="rail-undo"
            title="Undo Drawing (Ctrl+Z)"
            onClick={onUndo}
            disabled={!canUndo}
            className="flex h-6 w-3.5 items-center justify-center rounded text-slate-400 hover:text-white disabled:opacity-30"
          >
            <Undo2 className="h-3 w-3" />
          </button>
          <button
            data-testid="rail-redo"
            title="Redo Drawing (Ctrl+Y)"
            onClick={onRedo}
            disabled={!canRedo}
            className="flex h-6 w-3.5 items-center justify-center rounded text-slate-400 hover:text-white disabled:opacity-30"
          >
            <Redo2 className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Zoom In / Out / Reset */}
      <button
        data-testid="rail-zoom-in"
        title="Zoom In"
        onClick={onZoomIn}
        className="group relative flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-all hover:bg-white/[0.06] hover:text-slate-200"
      >
        <ZoomIn className="h-3.5 w-3.5" />
        <span className="pointer-events-none absolute left-full ml-2 hidden whitespace-nowrap rounded-lg border border-white/10 bg-[#0F172A] px-2 py-1 text-[10px] uppercase tracking-wider text-slate-200 shadow-xl group-hover:block z-50">
          Zoom In
        </span>
      </button>

      <button
        data-testid="rail-zoom-out"
        title="Zoom Out"
        onClick={onZoomOut}
        className="group relative flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-all hover:bg-white/[0.06] hover:text-slate-200"
      >
        <ZoomOut className="h-3.5 w-3.5" />
        <span className="pointer-events-none absolute left-full ml-2 hidden whitespace-nowrap rounded-lg border border-white/10 bg-[#0F172A] px-2 py-1 text-[10px] uppercase tracking-wider text-slate-200 shadow-xl group-hover:block z-50">
          Zoom Out
        </span>
      </button>

      <button
        data-testid="rail-reset-fit"
        title="Auto Fit Chart"
        onClick={onResetZoom}
        className="group relative flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-all hover:bg-white/[0.06] hover:text-slate-200"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        <span className="pointer-events-none absolute left-full ml-2 hidden whitespace-nowrap rounded-lg border border-white/10 bg-[#0F172A] px-2 py-1 text-[10px] uppercase tracking-wider text-slate-200 shadow-xl group-hover:block z-50">
          Auto Fit
        </span>
      </button>

      <button
        data-testid="rail-take-snapshot"
        title="Share Chart / Copy Snapshot Image"
        onClick={onTakeSnapshot}
        className="group relative flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-all hover:bg-emerald-500/20 hover:text-emerald-300"
      >
        <Camera className="h-3.5 w-3.5" />
        <span className="pointer-events-none absolute left-full ml-2 hidden whitespace-nowrap rounded-lg border border-emerald-500/30 bg-[#0F172A] px-2 py-1 text-[10px] uppercase tracking-wider text-emerald-300 shadow-xl group-hover:block z-50">
          Snapshot
        </span>
      </button>

      {/* Clear Drawings */}
      {drawingCount > 0 && (
        <button
          data-testid="rail-clear-drawings"
          title={`Clear All Drawings (${drawingCount})`}
          onClick={onClearDrawings}
          className="group relative flex h-7 w-7 items-center justify-center rounded-lg text-rose-400 transition-all hover:bg-rose-500/20 hover:text-rose-300"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span className="pointer-events-none absolute left-full ml-2 hidden whitespace-nowrap rounded-lg border border-rose-500/20 bg-[#0F172A] px-2 py-1 text-[10px] uppercase tracking-wider text-rose-300 shadow-xl group-hover:block z-50">
            Clear ({drawingCount})
          </span>
        </button>
      )}
    </div>
  );
};
