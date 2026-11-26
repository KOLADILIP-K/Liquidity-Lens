import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { TrendingUp, TrendingDown } from "lucide-react";
import { FeedBadge } from "./FeedBadge";

const CARD_W = 288;
const CARD_H = 250;

export const HoverDetailCard = ({
  detail,
  children,
  className = "",
  testId,
  triggerTestId,
  tabIndex = 0,
  onOpenChange,
}) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0, below: true });
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const triggerRef = useRef(null);
  const timer = useRef(null);
  const reduced = useReducedMotion();
  const hoverCapable =
    typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches;

  const clearTimer = () => clearTimeout(timer.current);

  const openCard = useCallback(() => {
    clearTimer();
    const r = triggerRef.current?.getBoundingClientRect();
    if (!r) return;
    let x = r.left + r.width / 2 - CARD_W / 2;
    x = Math.max(12, Math.min(x, window.innerWidth - CARD_W - 12));
    const below =
      r.bottom + CARD_H + 16 < window.innerHeight || r.top < CARD_H + 16;
    setPos({ x, y: below ? r.bottom + 10 : r.top - 10, below });
    setOpen(true);
    onOpenChange?.(true);
  }, [onOpenChange]);

  const closeNow = useCallback(() => {
    clearTimer();
    setOpen(false);
    setTilt({ rx: 0, ry: 0 });
    onOpenChange?.(false);
  }, [onOpenChange]);

  const scheduleClose = useCallback(() => {
    clearTimer();
    timer.current = setTimeout(closeNow, 180);
  }, [closeNow]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") closeNow();
    };
    const onScroll = () => closeNow();
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, { capture: true });
    };
  }, [open, closeNow]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const handleTilt = (e) => {
    if (reduced) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    setTilt({ rx: -py * 7, ry: px * 9 });
  };

  const card = createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="detail-card"
          data-testid={testId}
          initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: pos.below ? -6 : 6 }}
          animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: pos.below ? -4 : 4 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          style={{
            position: "fixed",
            left: pos.x,
            width: CARD_W,
            ...(pos.below ? { top: pos.y } : { bottom: window.innerHeight - pos.y }),
            transformOrigin: pos.below ? "top center" : "bottom center",
            zIndex: 80,
          }}
          onMouseEnter={clearTimer}
          onMouseLeave={scheduleClose}
        >
          <div
            className="panel-metal rounded-2xl p-4 shadow-[0_28px_70px_rgba(0,0,0,0.7),0_0_0_1px_rgba(245,158,11,0.14),0_0_44px_rgba(245,158,11,0.09)]"
            style={{
              transform: reduced
                ? undefined
                : `perspective(700px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              transition: "transform 0.18s ease-out",
            }}
            onMouseMove={handleTilt}
            onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-ticker text-sm font-semibold tracking-wide text-white">
                  {detail.name}
                </p>
                <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500">
                  {detail.category}
                </p>
              </div>
              <FeedBadge state={detail.state || "simulated"} testId={`${testId}-badge`} />
            </div>
            <div className="mt-3 flex items-end justify-between gap-3">
              <p className="font-tickermono text-xl font-semibold tracking-tight text-white">
                {detail.price}
              </p>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-1 font-tickermono text-[11px] font-medium ${
                  detail.positive
                    ? "bg-emerald-500/10 text-emerald-400"
                    : "bg-rose-500/10 text-rose-400"
                }`}
              >
                {detail.positive ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                {detail.change}
              </span>
            </div>
            <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-amber-200/70">
              {detail.session}
            </p>
            <p className="mt-2.5 border-t border-white/[0.07] pt-2.5 text-xs leading-relaxed text-slate-400">
              {detail.note}
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );

  return (
    <>
      <div
        ref={triggerRef}
        data-testid={triggerTestId}
        className={className}
        tabIndex={tabIndex}
        role="button"
        aria-expanded={open}
        aria-label={`${detail.name} — simulated details`}
        onMouseEnter={() => hoverCapable && openCard()}
        onMouseLeave={() => hoverCapable && scheduleClose()}
        onFocus={openCard}
        onBlur={scheduleClose}
        onClick={(e) => {
          e.stopPropagation();
          if (!hoverCapable) (open ? closeNow() : openCard());
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            open ? closeNow() : openCard();
          }
        }}
      >
        {children}
      </div>
      {card}
    </>
  );
};
