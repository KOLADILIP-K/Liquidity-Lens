import React, { useState } from "react";
import { X, Layers, Copy, Check, ChevronDown } from "lucide-react";
import { calculateRegionPivots } from "@/lib/indicators";

export const RegionPivotsCard = ({ box, onClose, symbol = "NIFTY 50" }) => {
  const [style, setStyle] = useState("fibonacci"); // fibonacci, classic, camarilla, woodie, demark
  const [copied, setCopied] = useState(false);

  if (!box) return null;

  const high = Math.max(box.p1, box.p2);
  const low = Math.min(box.p1, box.p2);
  const close = box.p2;
  const pivots = calculateRegionPivots(high, low, close);

  const STYLES = [
    { id: "fibonacci", name: "Fibonacci Retracement" },
    { id: "classic", name: "Floor Classic Pivots" },
    { id: "camarilla", name: "Camarilla Pivots" },
    { id: "woodie", name: "Woodie Pivots" },
    { id: "demark", name: "DeMark Pivots" },
  ];

  const getLevels = () => {
    if (style === "fibonacci") {
      const { fibonacci: f } = pivots;
      return [
        { label: "Fib R3 (100.0%)", val: f.R3, color: "#f43f5e" },
        { label: "Fib R2 (61.8%)", val: f.R2, color: "#fb7185" },
        { label: "Fib R1 (38.2%)", val: f.R1, color: "#fda4af" },
        { label: "Pivot P", val: f.P, color: "#eab308" },
        { label: "Fib S1 (38.2%)", val: f.S1, color: "#67e8f9" },
        { label: "Fib S2 (61.8%)", val: f.S2, color: "#38bdf8" },
        { label: "Fib S3 (100.0%)", val: f.S3, color: "#0284c7" },
      ];
    }
    if (style === "classic") {
      const { classic: c } = pivots;
      return [
        { label: "Classic R3", val: c.R3, color: "#f43f5e" },
        { label: "Classic R2", val: c.R2, color: "#fb7185" },
        { label: "Classic R1", val: c.R1, color: "#fda4af" },
        { label: "Pivot P", val: c.P, color: "#eab308" },
        { label: "Classic S1", val: c.S1, color: "#67e8f9" },
        { label: "Classic S2", val: c.S2, color: "#38bdf8" },
        { label: "Classic S3", val: c.S3, color: "#0284c7" },
      ];
    }
    if (style === "camarilla") {
      const { camarilla: cam } = pivots;
      return [
        { label: "Camarilla R4 (Breakout)", val: cam.R4, color: "#f43f5e" },
        { label: "Camarilla R3 (Sell Target)", val: cam.R3, color: "#fb7185" },
        { label: "Pivot P", val: cam.P, color: "#eab308" },
        { label: "Camarilla S3 (Buy Target)", val: cam.S3, color: "#38bdf8" },
        { label: "Camarilla S4 (Breakout)", val: cam.S4, color: "#0284c7" },
      ];
    }
    if (style === "woodie") {
      const { woodie: w } = pivots;
      return [
        { label: "Woodie R2", val: w.R2, color: "#f43f5e" },
        { label: "Woodie R1", val: w.R1, color: "#fb7185" },
        { label: "Woodie P", val: w.P, color: "#eab308" },
        { label: "Woodie S1", val: w.S1, color: "#38bdf8" },
        { label: "Woodie S2", val: w.S2, color: "#0284c7" },
      ];
    }
    const { demark: d } = pivots;
    return [
      { label: "DeMark R1", val: d.R1, color: "#f43f5e" },
      { label: "DeMark P", val: d.P, color: "#eab308" },
      { label: "DeMark S1", val: d.S1, color: "#38bdf8" },
    ];
  };

  const copyValues = () => {
    const lines = getLevels().map((l) => `${l.label}: ${l.val.toFixed(2)}`);
    lines.unshift(`=== ${symbol} Region Pivots (${style.toUpperCase()}) ===`);
    lines.unshift(`Range: High=${high.toFixed(2)}, Low=${low.toFixed(2)}, Width=${(high - low).toFixed(2)} pts`);
    navigator.clipboard.writeText(lines.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="absolute right-6 top-6 z-40 w-80 rounded-2xl border border-white/10 bg-[#090D15]/95 p-4 shadow-2xl backdrop-blur-md animate-in slide-in-from-top-2">
      <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-cyan-400" />
          <h4 className="font-ticker text-xs font-semibold text-white">Region Pivots Analyzer</h4>
        </div>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-white transition-colors"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between font-mono text-[10px] text-slate-400">
        <span>High: <strong className="text-emerald-400">{high.toFixed(2)}</strong></span>
        <span>Low: <strong className="text-rose-400">{low.toFixed(2)}</strong></span>
        <span>Width: <strong className="text-amber-400">{(high - low).toFixed(2)} pts</strong></span>
      </div>

      {/* Style selector */}
      <div className="mt-3 flex gap-1 overflow-x-auto pb-1 scrollbar-none">
        {STYLES.map((s) => (
          <button
            key={s.id}
            onClick={() => setStyle(s.id)}
            className={`whitespace-nowrap rounded-md px-2 py-1 font-mono text-[9px] uppercase tracking-wider transition-colors ${
              style === s.id
                ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                : "bg-white/[0.03] text-slate-400 border border-transparent hover:text-slate-200"
            }`}
          >
            {s.name.split(" ")[0]}
          </button>
        ))}
      </div>

      {/* Levels Table */}
      <div className="mt-3 max-h-48 space-y-1.5 overflow-y-auto pr-1">
        {getLevels().map((lvl, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between rounded-lg border border-white/[0.04] bg-white/[0.02] px-2.5 py-1.5 font-mono text-[11px]"
          >
            <span style={{ color: lvl.color }} className="font-semibold text-[10px]">
              {lvl.label}
            </span>
            <span className="font-tickermono text-white">{lvl.val.toFixed(2)}</span>
          </div>
        ))}
      </div>

      {/* Actions */}
      <div className="mt-3 flex items-center justify-between border-t border-white/[0.08] pt-2.5">
        <span className="font-mono text-[9px] text-slate-500">Auto-calculated</span>
        <button
          onClick={copyValues}
          className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[10px] text-slate-300 transition-colors hover:bg-white/10"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied" : "Copy Levels"}
        </button>
      </div>
    </div>
  );
};
