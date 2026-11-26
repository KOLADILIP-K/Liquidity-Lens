import { useEffect } from "react";
import Lenis from "lenis";
import { Toaster } from "sonner";
import { Header } from "@/components/landing/Header";
import { Hero } from "@/components/landing/Hero";
import { TickerMarquee } from "@/components/landing/TickerMarquee";
import { Pillars } from "@/components/landing/Pillars";
import { Markets } from "@/components/landing/Markets";
import { Modules } from "@/components/landing/Modules";
import { HeatmapSection } from "@/components/landing/HeatmapSection";
import { Workflow } from "@/components/landing/Workflow";
import { WaitlistCTA } from "@/components/landing/WaitlistCTA";
import { Footer } from "@/components/landing/Footer";

export default function LandingPage() {
  useEffect(() => {
    const lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    window.__lenis = lenis;
    let rafId;
    const raf = (time) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      window.__lenis = null;
    };
  }, []);

  return (
    <div className="min-h-screen overflow-x-clip bg-[#06080C] text-slate-200" data-testid="landing-page">
      <Toaster theme="dark" position="bottom-right" />
      <Header />
      <main>
        <Hero />
        <TickerMarquee />
        <Pillars />
        <Markets />
        <Modules />
        <HeatmapSection />
        <Workflow />
        <WaitlistCTA />
      </main>
      <Footer />
    </div>
  );
}
