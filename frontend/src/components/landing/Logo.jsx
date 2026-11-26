export const LogoMark = ({ className = "h-8 w-8" }) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <rect width="64" height="64" rx="14" fill="#0B0F17" stroke="rgba(255,255,255,0.1)" />
    <circle cx="32" cy="32" r="15" stroke="#F59E0B" strokeWidth="2.5" />
    <circle cx="32" cy="32" r="3.5" fill="#F59E0B" />
    <path d="M32 11v8M32 45v8M11 32h8M45 32h8" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
  </svg>
);

export const Logo = () => (
  <span className="flex items-center gap-2.5">
    <span className="relative">
      <LogoMark />
      <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-amber-500 animate-pulse-node" />
    </span>
    <span className="font-display text-lg font-bold tracking-tight text-white">
      Liquidity<span className="text-amber-500">Lens</span>
    </span>
  </span>
);
