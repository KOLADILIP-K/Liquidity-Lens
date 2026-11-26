import { motion } from "framer-motion";

export const Reveal = ({ children, delay = 0, className = "" }) => (
  <motion.div
    initial={{ opacity: 0, y: 32 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: "-80px" }}
    transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}
    className={className}
  >
    {children}
  </motion.div>
);

export const SectionHeading = ({ overline, title, sub, align = "center" }) => (
  <Reveal
    className={
      align === "center"
        ? "mx-auto max-w-3xl text-center"
        : "max-w-3xl text-left"
    }
  >
    <p className="font-mono text-xs uppercase tracking-[0.25em] text-amber-500">
      {overline}
    </p>
    <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
      {title}
    </h2>
    {sub && (
      <p className="mt-4 text-base leading-relaxed text-slate-400 sm:text-lg">
        {sub}
      </p>
    )}
  </Reveal>
);
