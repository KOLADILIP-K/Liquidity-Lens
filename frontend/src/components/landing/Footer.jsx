import { Logo } from "./Logo";
import { scrollToId } from "@/lib/scroll";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Features", id: "features" },
      { label: "Module previews", id: "modules" },
      { label: "Workflow", id: "workflow" },
    ],
  },
  {
    title: "Markets",
    links: [{ label: "Coverage", id: "markets" }, { label: "Early access", id: "waitlist" }],
  },
];

export const Footer = () => (
  <footer className="border-t border-white/[0.06] bg-[#05070A]" data-testid="footer">
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <Logo />
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-slate-500">
            Multi-market stop-loss hunt and liquidity-zone intelligence for
            active traders. Currently in Phase 1 — landing and foundation.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title}>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-slate-500">
              {col.title}
            </p>
            <ul className="mt-4 space-y-2.5">
              {col.links.map((link) => (
                <li key={link.label}>
                  <button
                    data-testid={`footer-link-${link.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                    onClick={() => scrollToId(link.id)}
                    className="text-sm text-slate-400 transition-colors hover:text-amber-400"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-slate-500">
            Legal
          </p>
          <ul className="mt-4 space-y-2.5">
            {["Terms", "Privacy", "Risk disclosure"].map((item) => (
              <li key={item}>
                <span
                  title="Coming soon"
                  className="cursor-not-allowed text-sm text-slate-600"
                >
                  {item} <span className="font-mono text-[10px] text-slate-700">(soon)</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-12 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5">
        <p className="text-xs leading-relaxed text-slate-500">
          <span className="font-semibold text-slate-400">Disclaimer:</span> All
          prices, liquidity levels, alerts, and events shown on this page are
          simulated sample data for design preview only. Nothing here is live
          market data, and no displayed zone or signal guarantees any market
          move. LiquidityLens is an analytics tool, not financial advice.
        </p>
      </div>

      <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-white/[0.06] pt-6 sm:flex-row sm:items-center">
        <p className="font-mono text-[11px] tracking-wide text-slate-600">
          © 2026 LiquidityLens. All rights reserved.
        </p>
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-amber-500/60">
          Phase 1 — Foundation build
        </p>
      </div>
    </div>
  </footer>
);
