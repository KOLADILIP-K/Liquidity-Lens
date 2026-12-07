import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Menu, X, LogIn, UserPlus, LogOut, ShieldCheck, Database } from "lucide-react";
import { Logo } from "./Logo";
import { scrollToId } from "@/lib/scroll";
import { useAuth } from "@/lib/authContext";

const NAV = [
  { id: "markets", label: "Markets", testId: "header-nav-markets" },
  { id: "features", label: "Features", testId: "header-nav-features" },
  { id: "modules", label: "Modules", testId: "header-nav-modules" },
  { route: "/liquidity-zones", label: "Liquidity Zones", testId: "header-nav-liquidity" },
  { id: "workflow", label: "Workflow", testId: "header-nav-workflow" },
];

const AuthButtons = ({ onDone }) => {
  const { user, isAuthenticated, openAuthModal, logout } = useAuth();
  const navigate = useNavigate();

  if (isAuthenticated && user) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="header-users-db-button"
          onClick={() => {
            onDone?.();
            navigate("/users");
          }}
          title="Registered Users Database"
          className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 font-mono text-xs text-slate-300 transition-colors hover:border-amber-500/40 hover:text-amber-300"
        >
          <Database className="h-3.5 w-3.5 text-amber-400" /> Users DB
        </button>
        <div
          data-testid="header-user-pill"
          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200"
          title={user.email}
        >
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          <span className="max-w-[120px] truncate">{user.name || user.email}</span>
        </div>
        <button
          type="button"
          data-testid="header-logout-button"
          onClick={() => {
            logout();
            onDone?.();
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-rose-500/40 hover:text-rose-300"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign out
        </button>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        data-testid="header-login-button"
        onClick={() => {
          onDone?.();
          openAuthModal("login");
        }}
        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.03] px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-amber-500/50 hover:text-amber-300"
      >
        <LogIn className="h-3.5 w-3.5" /> Sign In
      </button>
      <button
        type="button"
        data-testid="header-signup-button"
        onClick={() => {
          onDone?.();
          openAuthModal("signup");
        }}
        className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-4 py-2 text-sm font-semibold text-black transition-colors hover:bg-amber-400"
      >
        <UserPlus className="h-3.5 w-3.5" /> Sign Up
      </button>
    </>
  );
};

export const Header = () => {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const go = (item) => {
    setOpen(false);
    if (item.route) {
      navigate(item.route);
      window.scrollTo(0, 0);
      return;
    }
    if (location.pathname !== "/") {
      navigate("/");
      setTimeout(() => scrollToId(item.id), 120);
    } else {
      scrollToId(item.id);
    }
  };

  const isActive = (item) => item.route && location.pathname === item.route;

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/[0.06] bg-[#06080C]/80 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <button
          data-testid="header-logo"
          onClick={() => {
            if (location.pathname !== "/") navigate("/");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          aria-label="LiquidityLens home"
        >
          <Logo />
        </button>

        <nav className="hidden items-center gap-8 lg:flex" aria-label="Primary">
          {NAV.map((item) => (
            <button
              key={item.testId}
              data-testid={item.testId}
              onClick={() => go(item)}
              className={`text-sm font-medium transition-colors duration-200 ${
                isActive(item) ? "text-amber-400" : "text-slate-400 hover:text-white"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <AuthButtons />
        </div>

        <button
          data-testid="header-mobile-menu-button"
          className="rounded-lg border border-white/10 p-2 text-slate-300 lg:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div
          data-testid="header-mobile-menu"
          className="border-t border-white/[0.06] bg-[#06080C]/95 px-4 pb-6 pt-4 backdrop-blur-xl lg:hidden"
        >
          <nav className="flex flex-col gap-1" aria-label="Mobile">
            {NAV.map((item) => (
              <button
                key={item.testId}
                data-testid={`${item.testId}-mobile`}
                onClick={() => go(item)}
                className={`rounded-lg px-3 py-3 text-left text-base font-medium transition-colors hover:bg-white/5 ${
                  isActive(item) ? "text-amber-400" : "text-slate-300 hover:text-white"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
          <div className="mt-4 flex flex-wrap gap-3 px-3">
            <AuthButtons onDone={() => setOpen(false)} />
          </div>
        </div>
      )}
    </header>
  );
};
