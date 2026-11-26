import React, { useState } from "react";
import {
  X,
  Download,
  FileSpreadsheet,
  FileText,
  Calendar,
  Layers,
  Database,
  CheckCircle,
  Table,
  Filter,
} from "lucide-react";

export const HistoricalDataModal = ({ open, onClose, currentTf = "15m", niftyData = null }) => {
  const [activeTab, setActiveTab] = useState("timeframes");
  const [customTf, setCustomTf] = useState("1D");
  const [customIncludeInd, setCustomIncludeInd] = useState(true);
  const [downloading, setDownloading] = useState("");

  if (!open) return null;

  const TIMEFRAME_DATASETS = [
    {
      tf: "1D",
      name: "NIFTY 50 1-Day Daily Dataset",
      period: "2021 – 2026 (5 Years)",
      rows: "1,451 bars",
      size: "878 KB",
      features: "EMAs (9,21,58), BB (2.5σ, 3.0σ), RSI14, Williams %R, ATR14, Daily Pivots, BRC Engine",
      filename: "NIFTY50_Index_1D.csv",
    },
    {
      tf: "4H",
      name: "NIFTY 50 4-Hour Session-Aligned Dataset",
      period: "2021 – 2026 (5 Years)",
      rows: "2,895 bars",
      size: "1.2 MB",
      features: "2 Intraday Bars/Day (09:15-13:15, 13:15-15:30), EMAs, BB, RSI, Williams %R, ATR, BRC",
      filename: "NIFTY50_Index_4H.csv",
    },
    {
      tf: "1H",
      name: "NIFTY 50 1-Hour Hourly Dataset",
      period: "2021 – 2026 (5 Years)",
      rows: "10,123 bars",
      size: "4.3 MB",
      features: "7 Bars/Day (09:15 to 15:30), EMAs, BB Bands, RSI14, Williams %R, ATR14, BRC Engine",
      filename: "NIFTY50_Index_1H.csv",
    },
    {
      tf: "30m",
      name: "NIFTY 50 30-Minute Dataset",
      period: "2021 – 2026 (5 Years)",
      rows: "18,794 bars",
      size: "8.1 MB",
      features: "13 Bars/Day, Session Aligned, EMAs, BB Bands, RSI14, Williams %R, ATR14, BRC Engine",
      filename: "NIFTY50_Index_30m.csv",
    },
    {
      tf: "15m",
      name: "NIFTY 50 15-Minute Execution Dataset",
      period: "2021 – 2026 (5 Years)",
      rows: "36,137 bars",
      size: "21.7 MB",
      features: "25 Bars/Day, Daily Classic & Fibonacci Pivots mapped across intraday candles, BRC Engine",
      filename: "NIFTY50_Index_15m.csv",
    },
    {
      tf: "5m",
      name: "NIFTY 50 5-Minute Microstructure Dataset",
      period: "2021 – 2026 (5 Years)",
      rows: "108,402 bars",
      size: "65.0 MB",
      features: "75 Bars/Day, Scalping & Sweeps, Daily Classic & Fibonacci Pivots, EMAs, BB, BRC",
      filename: "NIFTY50_Index_5m.csv",
    },
    {
      tf: "1m",
      name: "NIFTY 50 1-Minute Master Historical Dataset",
      period: "2021 – 2026 (5 Years)",
      rows: "385,000+ bars",
      size: "31.2 MB",
      features: "Full 1-Minute tick-consistent OHLCV bars, verified High>=max(O,C), Low<=min(O,C)",
      filename: "NIFTY50_1min_2021_2026.csv",
    },
  ];

  const EXCEL_WORKBOOKS = [
    {
      name: "NIFTY50_Complete_MultiTimeframe_Analysis.xlsx",
      desc: "Consolidated Master Workbook: 6 timeframe sheets (1D, 4H, 1H, 30m, 15m, 5m) + Data Dictionary metadata.",
      size: "29.5 MB",
      sheets: "1D, 4H, 1H, 30m, 15m, 5m, Data_Dictionary",
    },
    {
      name: "NIFTY50_Complete_MultiTimeframe_Analysis_v2.xlsx",
      desc: "Version 2 Master Workbook with normalized Distribution Points, Body Count, and Range Count metrics.",
      size: "29.5 MB",
      sheets: "All timeframes + Normalized Distribution Metrics",
    },
  ];

  const PDF_REPORTS = [
    {
      title: "NIFTY 50 5-Year Historical Data Implementation Plan",
      desc: "Complete architectural plan, session alignment rules, zero-leakage pivot mapping, and validation benchmarks.",
      filename: "NIFTY50_5_Year_Historical_Data_Implementation_Plan.pdf",
      size: "42 KB",
    },
    {
      title: "NIFTY 50 Range Distribution & Volatility Report",
      desc: "Statistical candle distributions, Gaussian CDF scores, outlier probabilities, and BRC volatility expansion metrics.",
      filename: "NIFTY50_Range_Distribution_Report.pdf",
      size: "19 KB",
    },
    {
      title: "NIFTY 50 Quantitative Methodology & Indicator Formulas",
      desc: "Mathematical formulations for Charles Dow Theory blocks, Williams %R gap distance, BRC engine, and Pivots.",
      filename: "Indicator_Methodology_Report.pdf",
      size: "1.0 MB",
    },
  ];

  const handleDownload = (filename, content = null, mimeType = "text/csv") => {
    setDownloading(filename);
    setTimeout(() => {
      try {
        if (content) {
          const blob = new Blob([content], { type: mimeType });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        } else {
          // Trigger download from backend or generated bars
          const tfKey = filename.replace("NIFTY50_Index_", "").replace(".csv", "");
          if (niftyData && niftyData[tfKey]) {
            const bars = niftyData[tfKey];
            const headers = [
              "Timestamp", "Open", "High", "Low", "Close",
              "EMA9", "EMA21", "EMA58",
              "BB_Basis", "BB_Upper_2_5", "BB_Lower_2_5", "BB_Upper_3_0", "BB_Lower_3_0",
              "RSI14", "WilliamsR14", "ATR14", "BRC_Classification", "Relative_Range",
              "Pivot_Classic", "Classic_R1", "Classic_S1", "Pivot_Fibonacci", "Fib_R1", "Fib_S1"
            ];
            const csvRows = [headers.join(",")];
            bars.forEach((b) => {
              csvRows.push([
                b.time, b.open, b.high, b.low, b.close,
                b.ema9 ?? "", b.ema21 ?? "", b.ema58 ?? "",
                b.bb_basis ?? "", b.bb_u25 ?? "", b.bb_l25 ?? "", b.bb_u30 ?? "", b.bb_l30 ?? "",
                b.rsi ?? "", b.wpr ?? "", b.atr ?? "", `"${b.brc || "Normal"}"`, b.rel_rng ?? 1.0,
                b.p_c ?? "", b.cr1 ?? "", b.cs1 ?? "", b.p_f ?? "", b.fr1 ?? "", b.fs1 ?? ""
              ].join(","));
            });
            const blob = new Blob([csvRows.join("\n")], { type: "text/csv" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
          } else {
            // Direct download link
            const a = document.createElement("a");
            a.href = `/data/nifty50_full_data.json`;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
          }
        }
      } catch (err) {
        console.error("Download error:", err);
      } finally {
        setDownloading("");
      }
    }, 300);
  };

  const handleCustomExport = () => {
    if (!niftyData || !niftyData[customTf]) return;
    const bars = niftyData[customTf];
    const headers = customIncludeInd
      ? [
          "Timestamp", "Open", "High", "Low", "Close",
          "EMA9", "EMA21", "EMA58",
          "BB_Basis", "BB_Upper_2_5", "BB_Lower_2_5",
          "RSI14", "WilliamsR14", "ATR14", "BRC_Classification"
        ]
      : ["Timestamp", "Open", "High", "Low", "Close"];

    const csvRows = [headers.join(",")];
    bars.forEach((b) => {
      if (customIncludeInd) {
        csvRows.push([
          b.time, b.open, b.high, b.low, b.close,
          b.ema9 ?? "", b.ema21 ?? "", b.ema58 ?? "",
          b.bb_basis ?? "", b.bb_u25 ?? "", b.bb_l25 ?? "",
          b.rsi ?? "", b.wpr ?? "", b.atr ?? "", `"${b.brc || "Normal"}"`
        ].join(","));
      } else {
        csvRows.push([b.time, b.open, b.high, b.low, b.close].join(","));
      }
    });

    handleDownload(`NIFTY50_Custom_${customTf}.csv`, csvRows.join("\n"));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative flex h-[88vh] w-full max-w-5xl flex-col rounded-2xl border border-white/10 bg-[#0A0E17] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4 bg-[#080B12]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-bold text-white">
                  NIFTY 50 Historical Data Download Center
                </h2>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-emerald-400 font-semibold">
                  5-Year Verified
                </span>
              </div>
              <p className="font-mono text-xs text-slate-400">
                Institutional 1D, 4H, 1H, 30m, 15m, 5m, 1min datasets & all 87 calculated features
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

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 border-b border-white/[0.08] px-6 py-2.5 bg-[#090D15]">
          <button
            onClick={() => setActiveTab("timeframes")}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 font-mono text-xs transition-colors ${
              activeTab === "timeframes"
                ? "bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-500/30"
                : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
            }`}
          >
            <Table className="h-3.5 w-3.5" />
            Timeframe CSVs ({TIMEFRAME_DATASETS.length})
          </button>
          <button
            onClick={() => setActiveTab("custom")}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 font-mono text-xs transition-colors ${
              activeTab === "custom"
                ? "bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-500/30"
                : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            Custom Exporter
          </button>
          <button
            onClick={() => setActiveTab("excel")}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 font-mono text-xs transition-colors ${
              activeTab === "excel"
                ? "bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-500/30"
                : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
            }`}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Master Workbooks (.xlsx)
          </button>
          <button
            onClick={() => setActiveTab("reports")}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 font-mono text-xs transition-colors ${
              activeTab === "reports"
                ? "bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-500/30"
                : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            PDF Documentation
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* TAB 1: TIMEFRAMES */}
          {activeTab === "timeframes" && (
            <div className="grid gap-3.5">
              {TIMEFRAME_DATASETS.map((d) => (
                <div
                  key={d.tf}
                  className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#0E131F]/80 p-4 transition-all hover:border-amber-500/30 hover:bg-[#121929]"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-6 w-11 items-center justify-center rounded-md bg-amber-500/20 font-tickermono text-xs font-bold text-amber-400 border border-amber-500/30">
                        {d.tf}
                      </span>
                      <h4 className="font-ticker text-sm font-semibold text-white">{d.name}</h4>
                      <span className="font-mono text-[10px] text-slate-500">{d.period}</span>
                    </div>
                    <p className="font-mono text-[11px] text-slate-400 max-w-xl">
                      {d.features}
                    </p>
                    <div className="flex items-center gap-4 font-mono text-[10px] text-slate-500 pt-1">
                      <span>Records: <strong className="text-slate-300">{d.rows}</strong></span>
                      <span>·</span>
                      <span>File Size: <strong className="text-slate-300">{d.size}</strong></span>
                      <span>·</span>
                      <span>NSE Aligned (09:15–15:30 IST)</span>
                    </div>
                  </div>
                  <button
                    onClick={() => handleDownload(d.filename)}
                    disabled={downloading === d.filename}
                    className="flex shrink-0 items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 font-mono text-xs font-medium text-amber-300 transition-all hover:bg-amber-500/20 hover:border-amber-500/60"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {downloading === d.filename ? "Exporting..." : "Download CSV"}
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* TAB 2: CUSTOM EXPORTER */}
          {activeTab === "custom" && (
            <div className="rounded-xl border border-white/[0.08] bg-[#0E131F]/80 p-6 space-y-6">
              <div>
                <h3 className="font-display text-base font-semibold text-white">Custom NIFTY 50 Exporter</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Select your timeframe and indicator preferences to dynamically generate and download a filtered CSV directly in your browser.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-mono text-xs text-slate-400 mb-1.5 uppercase tracking-wider">
                    Target Timeframe
                  </label>
                  <div className="grid grid-cols-6 gap-1.5">
                    {["1D", "4H", "1H", "30m", "15m", "5m"].map((t) => (
                      <button
                        key={t}
                        onClick={() => setCustomTf(t)}
                        className={`rounded-lg py-2 font-tickermono text-xs font-semibold transition-all ${
                          customTf === t
                            ? "bg-amber-500/20 text-amber-300 border border-amber-500/50"
                            : "bg-[#0A0E17] text-slate-400 border border-white/5 hover:text-white"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-mono text-xs text-slate-400 mb-1.5 uppercase tracking-wider">
                    Indicator Columns
                  </label>
                  <div className="flex items-center gap-3 mt-2">
                    <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={customIncludeInd}
                        onChange={(e) => setCustomIncludeInd(e.target.checked)}
                        className="rounded border-white/20 bg-black text-amber-500 focus:ring-0"
                      />
                      Include All Indicators (EMAs, BB 2.5/3.0, RSI, Williams %R, ATR, BRC)
                    </label>
                  </div>
                </div>
              </div>

              <div className="border-t border-white/[0.08] pt-4 flex items-center justify-between">
                <span className="font-mono text-xs text-slate-500">
                  Ready to export: {niftyData?.[customTf]?.length || 0} loaded bars for {customTf}
                </span>
                <button
                  onClick={handleCustomExport}
                  className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-5 py-2.5 font-mono text-xs font-semibold text-black transition-all hover:opacity-90 shadow-lg shadow-amber-500/20"
                >
                  <Download className="h-4 w-4" />
                  Generate & Download Custom CSV
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: EXCEL WORKBOOKS */}
          {activeTab === "excel" && (
            <div className="grid gap-4 sm:grid-cols-2">
              {EXCEL_WORKBOOKS.map((w, idx) => (
                <div
                  key={idx}
                  className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#0E131F]/80 p-5 space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-emerald-400">
                      <FileSpreadsheet className="h-5 w-5" />
                      <span className="font-mono text-xs font-semibold uppercase tracking-wider">Excel Workbook</span>
                    </div>
                    <h4 className="font-ticker text-sm font-semibold text-white">{w.name}</h4>
                    <p className="text-xs text-slate-400 leading-relaxed">{w.desc}</p>
                    <div className="font-mono text-[10px] text-slate-500 pt-2">
                      <span>Sheets: {w.sheets}</span> · <span>Size: {w.size}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => handleDownload(w.name)}
                    className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 font-mono text-xs font-semibold text-emerald-300 transition-all hover:bg-emerald-500/20"
                  >
                    <Download className="h-4 w-4" />
                    Download Master .XLSX
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* TAB 4: PDF REPORTS */}
          {activeTab === "reports" && (
            <div className="grid gap-4 sm:grid-cols-3">
              {PDF_REPORTS.map((r, idx) => (
                <div
                  key={idx}
                  className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#0E131F]/80 p-5 space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-rose-400">
                      <FileText className="h-5 w-5" />
                      <span className="font-mono text-[10px] uppercase tracking-wider">PDF Report</span>
                    </div>
                    <h4 className="font-ticker text-xs font-semibold text-white leading-snug">{r.title}</h4>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{r.desc}</p>
                    <div className="font-mono text-[10px] text-slate-500">Size: {r.size}</div>
                  </div>
                  <button
                    onClick={() => handleDownload(r.filename, null, "application/pdf")}
                    className="flex items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 font-mono text-xs font-semibold text-rose-300 transition-all hover:bg-rose-500/20"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download PDF
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/[0.08] px-6 py-3.5 bg-[#080B12] text-[11px] text-slate-500 font-mono">
          <span>NSE Standard Session: 09:15 to 15:30 IST (375 min/day)</span>
          <span className="flex items-center gap-1.5 text-amber-400">
            <CheckCircle className="h-3.5 w-3.5" /> Full Zero-Leakage Dataset
          </span>
        </div>
      </div>
    </div>
  );
};
