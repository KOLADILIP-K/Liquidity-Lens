import { Reveal, SectionHeading } from "./Reveal";
import { workflowSteps } from "@/data/simulated";

export const Workflow = () => (
  <section id="workflow" className="relative py-20 sm:py-28" data-testid="workflow-section">
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <SectionHeading
        overline="How it will work"
        title="From raw orderflow to a clear signal"
        sub="The pipeline behind every alert, designed so each stage can swap in live data providers without changing the product."
      />
      <div className="relative mt-16 grid gap-10 md:grid-cols-3 md:gap-8">
        <div
          className="absolute left-0 right-0 top-7 hidden border-t border-dashed border-white/[0.09] md:block"
          aria-hidden="true"
        />
        {workflowSteps.map((step, i) => (
          <Reveal key={step.step} delay={i * 0.12} className="relative">
            <div data-testid={`workflow-step-${i + 1}`}>
              <span className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-500/25 bg-[#0B0F17] font-mono text-sm font-semibold text-amber-400 shadow-[0_0_30px_rgba(245,158,11,0.12)]">
                {step.step}
              </span>
              <h3 className="mt-6 font-display text-lg font-semibold tracking-tight text-white">
                {step.title}
              </h3>
              <p className="mt-2.5 max-w-sm text-sm leading-relaxed text-slate-400">
                {step.body}
              </p>
            </div>
          </Reveal>
        ))}
      </div>
    </div>
  </section>
);
