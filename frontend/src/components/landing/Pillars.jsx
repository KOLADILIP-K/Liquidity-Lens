import { Crosshair, Layers, Globe2, Bot } from "lucide-react";
import { Reveal, SectionHeading } from "./Reveal";
import { pillars } from "@/data/simulated";

const ICONS = { Crosshair, Layers, Globe2, Bot };

export const Pillars = () => (
  <section id="features" className="relative py-20 sm:py-28" data-testid="pillars-section">
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <SectionHeading
        overline="What it does"
        title="Built for traders who read the hunt"
        sub="LiquidityLens is for active retail and semi-professional traders who watch multiple markets and want to know where liquidity sits before price reaches it."
      />
      <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {pillars.map((pillar, i) => {
          const Icon = ICONS[pillar.icon];
          return (
            <Reveal key={pillar.title} delay={i * 0.08}>
              <div
                data-testid={`pillar-${pillar.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                className="group panel-metal h-full rounded-2xl p-6 transition-all duration-500 hover:-translate-y-1.5 hover:border-amber-500/25 hover:shadow-[0_20px_50px_rgba(0,0,0,0.5),0_0_40px_rgba(245,158,11,0.08)]"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-500/20 bg-amber-500/[0.08] text-amber-400 transition-colors duration-300 group-hover:bg-amber-500/[0.15]">
                    <Icon className="h-5 w-5" />
                  </span>
                  {pillar.badge && (
                    <span className="rounded-full border border-white/10 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-slate-500">
                      {pillar.badge}
                    </span>
                  )}
                </div>
                <h3 className="mt-5 font-display text-lg font-semibold tracking-tight text-white">
                  {pillar.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
                  {pillar.body}
                </p>
              </div>
            </Reveal>
          );
        })}
      </div>
    </div>
  </section>
);
