import { useState } from "react";
import { ArrowRight, Check, ShieldCheck, Sparkles, BellRing } from "lucide-react";
import { toast } from "sonner";
import { Reveal } from "./Reveal";

const PERKS = [
  { icon: BellRing, text: "First access when the dashboard opens" },
  { icon: Sparkles, text: "Founding-member pricing locked for life" },
  { icon: ShieldCheck, text: "Direct line to shape the module roadmap" },
];

export const WaitlistCTA = () => {
  const [email, setEmail] = useState("");
  const [joined, setJoined] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    if (!email.includes("@")) {
      toast.error("Enter a valid email to join the early-access list.");
      return;
    }
    setJoined(true);
    // Placeholder — Phase 2 wires this to a real waitlist backend.
    toast.success("You're on the early-access list (demo — nothing is stored yet).");
  };

  return (
    <section id="waitlist" className="relative py-20 sm:py-28" data-testid="waitlist-section">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="panel-glass relative overflow-hidden rounded-3xl p-8 sm:p-12 lg:p-16">
            <div
              className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-amber-500/[0.14] blur-[100px]"
              aria-hidden="true"
            />
            <div
              className="absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-amber-600/[0.08] blur-[90px]"
              aria-hidden="true"
            />
            <div className="relative grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.25em] text-amber-500">
                  Early access
                </p>
                <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  Get notified when the lens opens.
                </h2>
                <p className="mt-4 max-w-md text-base leading-relaxed text-slate-400">
                  The dashboard is in active build. Join the list and we'll ping
                  you the moment Phase 2 goes live with real market data.
                </p>
                <form onSubmit={submit} className="mt-8 flex max-w-md flex-col gap-3 sm:flex-row">
                  <input
                    data-testid="cta-email-input"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="trader@yourdesk.com"
                    aria-label="Email for early access"
                    className="h-12 flex-1 rounded-full border border-white/10 bg-white/[0.04] px-5 text-sm text-white placeholder:text-slate-500 outline-none transition-colors focus:border-amber-500/50 focus:ring-2 focus:ring-amber-500/20"
                  />
                  <button
                    data-testid="cta-submit-button"
                    type="submit"
                    className={`inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold transition-all duration-300 ${
                      joined
                        ? "bg-emerald-500/15 text-emerald-400 ring-1 ring-inset ring-emerald-500/30"
                        : "bg-amber-500 text-[#06080C] shadow-[0_0_36px_rgba(245,158,11,0.35)] hover:bg-amber-400"
                    }`}
                  >
                    {joined ? (
                      <>
                        <Check className="h-4 w-4" /> On the list
                      </>
                    ) : (
                      <>
                        Notify me <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>
              </div>
              <ul className="space-y-4">
                {PERKS.map((perk) => (
                  <li key={perk.text} className="flex items-center gap-3.5 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-500/20 bg-amber-500/[0.08] text-amber-400">
                      <perk.icon className="h-4 w-4" />
                    </span>
                    <span className="text-sm text-slate-300">{perk.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
};
