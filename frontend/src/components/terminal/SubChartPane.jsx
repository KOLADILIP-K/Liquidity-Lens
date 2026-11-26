import React, { useRef, useEffect } from "react";

export const SubChartPane = ({
  type = "rsi", // 'rsi' or 'wpr'
  data = [],
  title = "RSI (14)",
  onClose,
}) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data || data.length === 0) return;
    const ctx = canvas.getContext("2d");
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = width * window.devicePixelRatio;
    canvas.height = height * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

    ctx.clearRect(0, 0, width, height);

    const isRsi = type === "rsi";
    const minVal = isRsi ? 0 : -100;
    const maxVal = isRsi ? 100 : 0;
    const obVal = isRsi ? 70 : -20;
    const osVal = isRsi ? 30 : -80;
    const midVal = isRsi ? 50 : -50;

    const valToY = (v) => height - ((v - minVal) / (maxVal - minVal)) * height;

    // Draw background guide lines
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);

    // Overbought line (Rose)
    const yOb = valToY(obVal);
    ctx.strokeStyle = "rgba(244, 63, 94, 0.4)";
    ctx.beginPath();
    ctx.moveTo(0, yOb);
    ctx.lineTo(width, yOb);
    ctx.stroke();

    // Middle line (Slate)
    const yMid = valToY(midVal);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.2)";
    ctx.beginPath();
    ctx.moveTo(0, yMid);
    ctx.lineTo(width, yMid);
    ctx.stroke();

    // Oversold line (Emerald)
    const yOs = valToY(osVal);
    ctx.strokeStyle = "rgba(16, 185, 129, 0.4)";
    ctx.beginPath();
    ctx.moveTo(0, yOs);
    ctx.lineTo(width, yOs);
    ctx.stroke();

    ctx.setLineDash([]);

    // Draw shaded band between OS and OB
    ctx.fillStyle = isRsi ? "rgba(99, 102, 241, 0.04)" : "rgba(14, 165, 233, 0.04)";
    ctx.fillRect(0, yOb, width, yOs - yOb);

    // Draw indicator curve
    const points = data.filter((d) => d && d.value !== null && !isNaN(d.value));
    if (points.length < 2) return;

    const stepX = width / (points.length - 1);
    ctx.beginPath();
    ctx.lineWidth = 1.75;
    ctx.strokeStyle = isRsi ? "#818cf8" : "#38bdf8";

    points.forEach((p, idx) => {
      const x = idx * stepX;
      const y = valToY(p.value);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Draw text labels
    ctx.font = "10px monospace";
    ctx.fillStyle = "rgba(244, 63, 94, 0.7)";
    ctx.fillText(`${obVal}`, 6, yOb - 3);

    ctx.fillStyle = "rgba(16, 185, 129, 0.7)";
    ctx.fillText(`${osVal}`, 6, yOs + 11);

    const latest = points[points.length - 1];
    if (latest) {
      const valColor =
        latest.value >= obVal ? "#f43f5e" : latest.value <= osVal ? "#10b981" : "#e2e8f0";
      ctx.fillStyle = valColor;
      ctx.fillText(`${latest.value.toFixed(1)}`, width - 36, valToY(latest.value) - 4);
    }
  }, [data, type]);

  const latestVal = data && data.length > 0 ? data[data.length - 1]?.value : null;

  return (
    <div className="relative mt-2 h-28 rounded-xl border border-white/[0.08] bg-[#080C14] p-2">
      <div className="absolute left-3 top-2 z-10 flex items-center gap-2">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-300">
          {title}
        </span>
        {latestVal !== null && latestVal !== undefined && (
          <span className="font-tickermono text-xs font-bold text-amber-400">
            {latestVal.toFixed(2)}
          </span>
        )}
      </div>

      {onClose && (
        <button
          onClick={onClose}
          data-testid={`delete-${type}-pane`}
          title={`Delete ${title} from chart`}
          className="absolute right-3 top-2 z-10 flex items-center gap-1 rounded border border-transparent px-1.5 py-0.5 font-mono text-[10px] text-slate-500 transition-colors hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-400"
        >
          ✕ Delete
        </button>
      )}

      <canvas ref={canvasRef} className="h-full w-full" />
    </div>
  );
};
