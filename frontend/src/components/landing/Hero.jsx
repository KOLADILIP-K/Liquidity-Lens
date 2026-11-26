import { useState } from "react";
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useReducedMotion,
} from "framer-motion";
import { ArrowRight, Check, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { MarketPanel } from "./MarketPanel";
import { heroPanels } from "@/data/simulated";
import { scrollToId } from "@/lib/scroll";

const HERO_BG =
  "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1Mjh8MHwxfHNlYXJjaHwxfHxkYXJrJTIwZmluYW5jaWFsJTIwbWFya2V0JTIwdHJhZGluZyUyMGNoYXJ0JTIwZ29sZCUyMGNyeXB0byUyMGJhY2tncm91bmR8ZW58MHx8fHwxNzkyNzY2ODYzfDA&ixlib=rb-4.1.0&q=85";

const MaskedLine = ({ children, delay }) => (
  <span className="block overflow-hidden pb-1">
    <motion.span
      className="block"
      initial={{ y: "112%" }}
      animate={{ y: 0 }}
      transition={{ duration: 0.95, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.span>
  </span>
);

const WaitlistForm = () => {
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
    <motion.form
      onSubmit={submit}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, delay: 1.0 }}
      className="mt-8 flex max-w-md flex-col gap-3 sm:flex-row"
    >
      <input
        data-testid="hero-waitlist-input"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="trader@yourdesk.com"
        aria-label="Email for early access"
        className="h-12 flex-1 rounded-full border border-white/10 bg-white/[0.04] px-5 text-sm text-white placeholder:text-slate-500 outline-none backdrop-blur transition-colors focus:border-amber-500/50 focus:ring-2 focus:ring-amber-500/20"
      />
      <button
        data-testid="hero-waitlist-submit"
        type="submit"
        className={`inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold transition-all duration-300 ${
          joined
            ? "bg-emerald-500/15 text-emerald-400 ring-1 ring-inset ring-emerald-500/30"
            : "bg-amber-500 text-[#06080C] shadow-[0_0_36px_rgba(245,158,11,0.35)] hover:bg-amber-400 hover:shadow-[0_0_48px_rgba(245,158,11,0.5)]"
        }`}
      >
        {joined ? (
          <>
            <Check className="h-4 w-4" /> You're on the list
          </>
        ) : (
          <>
            Request early access <ArrowRight className="h-4 w-4" />
          </>
        )}
      </button>
    </motion.form>
  );
};

export const Hero = () => {
  const reduced = useReducedMotion();
  const finePointer =
    typeof window !== "undefined" &&
    window.matchMedia("(pointer: fine)").matches;
  const parallaxEnabled = !reduced && finePointer;

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sceneRotateX = useSpring(useTransform(my, [-1, 1], [2.5, -2.5]), {
    stiffness: 55,
    damping: 16,
  });
  const sceneRotateY = useSpring(useTransform(mx, [-1, 1], [-3.5, 3.5]), {
    stiffness: 55,
    damping: 16,
  });

  const handleSceneMove = (e) => {
    if (!parallaxEnabled) return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set(((e.clientX - r.left) / r.width) * 2 - 1);
    my.set(((e.clientY - r.top) / r.height) * 2 - 1);
  };
  const resetScene = () => {
    mx.set(0);
    my.set(0);
  };

  return (
    <section
      className="relative overflow-hidden pt-[72px]"
      data-testid="hero-section"
      onMouseMove={handleSceneMove}
      onMouseLeave={resetScene}
    >
      <div className="absolute inset-0" aria-hidden="true">
        <img
          src={HERO_BG}
          alt=""
          className="h-full w-full object-cover opacity-[0.14]"
          loading="eager"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#06080C]/70 via-[#06080C]/85 to-[#06080C]" />
        <div className="grid-lines absolute inset-0 opacity-60" />
        <div className="absolute -top-32 right-[10%] h-96 w-96 rounded-full bg-amber-500/[0.09] blur-[130px]" />
        <div className="absolute bottom-0 left-[5%] h-72 w-72 rounded-full bg-amber-600/[0.06] blur-[110px]" />
      </div>

      <div className="relative mx-auto grid max-w-7xl gap-16 px-4 pb-20 pt-16 sm:px-6 sm:pt-24 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:px-8 lg:pb-28">
        <div>
          <h1
            data-testid="hero-headline"
            className="mt-2 font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl"
          >
            <MaskedLine delay={0.25}>Institutional liquidity,</MaskedLine>
            <MaskedLine delay={0.4}>
              <span className="text-glow-amber text-amber-400">stop-hunt</span> intelligence —
            </MaskedLine>
            <MaskedLine delay={0.55}>one lens.</MaskedLine>
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.75 }}
            className="mt-6 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg"
          >
            LiquidityLens maps where stop-losses cluster and where liquidity pools
            sit across <span className="text-slate-200">crypto, forex, commodities, Indian and US markets</span> —
            so active traders can see the zones where price is likely to react
            before it gets there.
          </motion.p>

          <WaitlistForm />

          <motion.button
            data-testid="hero-explore-previews"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 1.2 }}
            onClick={() => scrollToId("modules")}
            className="group mt-6 inline-flex items-center gap-2 text-sm font-medium text-slate-400 transition-colors hover:text-amber-400"
          >
            Explore the module previews
            <ChevronDown className="h-4 w-4 transition-transform duration-300 group-hover:translate-y-0.5" />
          </motion.button>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 1.35 }}
            className="mt-12 flex flex-wrap gap-x-10 gap-y-4 border-t border-white/[0.07] pt-7"
          >
            {[
              ["260", "instruments tracked"],
              ["5", "modules in build"],
              ["1", "AI copilot on the roadmap"],
            ].map(([num, label]) => (
              <div key={label}>
                <p className="font-display text-2xl font-bold text-white">{num}</p>
                <p className="mt-0.5 font-mono text-[11px] uppercase tracking-[0.16em] text-slate-500">
                  {label}
                </p>
              </div>
            ))}
          </motion.div>
        </div>

        <div className="perspective-1200 relative mx-auto h-[460px] w-full max-w-lg sm:h-[520px] lg:max-w-none">
          <div
            className="absolute inset-x-8 bottom-6 h-24 rounded-[100%] bg-amber-500/[0.08] blur-2xl"
            aria-hidden="true"
          />
          <motion.div
            className="preserve-3d relative h-full w-full"
            style={
              parallaxEnabled
                ? { rotateX: sceneRotateX, rotateY: sceneRotateY }
                : undefined
            }
            data-testid="hero-scene"
          >
            {heroPanels.map((panel) => (
              <MarketPanel key={panel.symbol} {...panel} />
            ))}
          </motion.div>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 1.5 }}
            className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/10 bg-black/50 px-4 py-1.5 font-mono text-[10px] uppercase tracking-[0.22em] text-slate-400 backdrop-blur"
          >
            Simulated real-time telemetry
          </motion.div>
        </div>
      </div>
    </section>
  );
};
