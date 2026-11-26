import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bitcoin, DollarSign, Gem, Landmark, LineChart, Search } from "lucide-react";
import { Reveal, SectionHeading } from "./Reveal";
import { HoverDetailCard } from "./HoverDetailCard";
import { MarketModal } from "./MarketModal";
import { InstrumentSelector } from "@/components/terminal/InstrumentSelector";
import { useInstrument } from "@/lib/instrumentContext";
import { INSTRUMENTS, registryDetail } from "@/data/registry";
import { markets, marketDetails, instrumentDetails } from "@/data/simulated";
import { useQuotes, applyLiveQuote } from "@/lib/quotesContext";
import { formatPrice } from "@/lib/marketEngine";

const ICONS = { Bitcoin, DollarSign, Gem, Landmark, LineChart };
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export const Markets = () => {
  const [activeMarket, setActiveMarket] = useState(null);
  const [selectorOpen, setSelectorOpen] = useState(false);
  const { setSymbol } = useInstrument();
  const { quotes } = useQuotes();
  const navigate = useNavigate();

  const selected = activeMarket
    ? activeMarket.name === "Indian Markets"
      ? {
          ...marketDetails[activeMarket.name],
          groups: [
            { label: "Indices", symbols: INSTRUMENTS.filter((i) => i.category === "index").map((i) => i.symbol) },
            { label: "Stocks", symbols: INSTRUMENTS.filter((i) => i.category === "india").map((i) => i.symbol) },
          ],
        }
      : { ...marketDetails[activeMarket.name], symbols: activeMarket.symbols }
    : null;

  const pickInstrument = (s) => {
    setSymbol(s);
    navigate("/liquidity-zones");
    window.scrollTo(0, 0);
  };

  return (
    <section id="markets" className="relative py-20 sm:py-28" data-testid="markets-section">
      <div
        className="absolute left-1/2 top-0 h-72 w-[42rem] max-w-full -translate-x-1/2 rounded-full bg-amber-500/[0.05] blur-[120px]"
        aria-hidden="true"
      />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          overline="Coverage"
          title="Five markets. One map of liquidity."
          sub="The same liquidity read, normalized across every venue you trade — no more juggling five terminals."
        />
        <Reveal className="mt-8 flex justify-center">
          <button
            data-testid="browse-instruments-button"
            onClick={() => setSelectorOpen(true)}
            aria-haspopup="dialog"
            className="inline-flex items-center gap-2.5 rounded-full border border-amber-500/30 bg-amber-500/[0.08] px-6 py-3 text-sm font-semibold text-amber-300 transition-all duration-300 hover:border-amber-500/50 hover:bg-amber-500/[0.14] hover:shadow-[0_0_30px_rgba(245,158,11,0.15)]"
          >
            <Search className="h-4 w-4" />
            Browse all 260 instruments
          </button>
        </Reveal>
        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {markets.map((market, i) => {
            const Icon = ICONS[market.icon];
            return (
              <Reveal key={market.name} delay={i * 0.07} className="h-full">
                <div
                  data-testid={`market-card-${slug(market.name)}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`${market.name} — open segment overview`}
                  aria-haspopup="dialog"
                  onClick={() => setActiveMarket(market)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setActiveMarket(market);
                    }
                  }}
                  className="group flex h-full cursor-pointer flex-col rounded-2xl border border-white/[0.07] bg-[#0B0F17]/70 p-6 transition-all duration-500 hover:-translate-y-1 hover:border-amber-500/20 hover:bg-[#111622]/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500/50"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-300 transition-colors duration-300 group-hover:border-amber-500/30 group-hover:text-amber-400">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="font-display text-lg font-semibold tracking-tight text-white">
                      {market.name}
                    </h3>
                    <span className="ml-auto rounded-full border border-white/[0.08] px-2 py-0.5 font-mono text-[10px] text-slate-500">
                      {market.symbols.length}
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-400">{market.body}</p>
                  <div
                    className="slim-scroll mt-4 flex max-h-[120px] flex-wrap content-start gap-2 overflow-y-auto pr-1.5"
                    data-testid={`market-chips-${slug(market.name)}`}
                  >
                    {market.symbols.map((s) => (
                      <HoverDetailCard
                        key={s}
                        detail={applyLiveQuote(
                          instrumentDetails[s] ?? registryDetail(s),
                          quotes[s],
                          (p) => formatPrice(s, p)
                        )}
                        testId={`chip-detail-${slug(s)}`}
                        triggerTestId={`market-chip-${slug(s)}`}
                        className="inline-flex cursor-pointer rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 font-mono text-[11px] tracking-wide text-slate-300 transition-colors duration-200 hover:border-amber-500/30 hover:text-amber-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500/50"
                      >
                        {s}
                      </HoverDetailCard>
                    ))}
                  </div>
                  <p className="mt-auto pt-4 font-mono text-[10px] uppercase tracking-[0.18em] text-slate-600 transition-colors group-hover:text-amber-500/60">
                    Click for segment overview →
                  </p>
                </div>
              </Reveal>
            );
          })}
          <Reveal delay={markets.length * 0.07}>
            <div className="flex h-full flex-col justify-center rounded-2xl border border-dashed border-amber-500/25 bg-amber-500/[0.04] p-6">
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-amber-500">
                Roadmap
              </p>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                Options flow, on-chain liquidation maps, and broker-level depth are
                scoped for later phases as live data integrations come online.
              </p>
            </div>
          </Reveal>
        </div>
      </div>

      <MarketModal market={selected} onClose={() => setActiveMarket(null)} />
      <InstrumentSelector
        open={selectorOpen}
        onClose={() => setSelectorOpen(false)}
        onSelect={pickInstrument}
        testIdPrefix="landing-selector"
      />
    </section>
  );
};
