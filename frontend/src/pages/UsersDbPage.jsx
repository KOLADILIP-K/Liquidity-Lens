import { useCallback, useEffect, useState } from "react";
import {
  Database,
  Mail,
  RefreshCw,
  Download,
  Search,
  Trash2,
  ShieldCheck,
  Clock,
  Users,
  KeyRound,
  CheckCircle2,
  XCircle,
  Server,
} from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Footer";
import { useAuth } from "@/lib/authContext";

const ADMIN_KEY_STORAGE = "ll-admin-api-key";

export default function UsersDbPage() {
  const { authApiUrl, setAuthApiUrl, backendStatus, checkHealth, apiFetch, user, isAuthenticated, openAuthModal } =
    useAuth();

  const [apiInput, setApiInput] = useState(authApiUrl || "");
  const [adminKey, setAdminKey] = useState(() => {
    try {
      return sessionStorage.getItem(ADMIN_KEY_STORAGE) || "";
    } catch {
      return "";
    }
  });
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState({ total: 0, verified: 0, unverified: 0, recent24h: 0 });
  const [dbMeta, setDbMeta] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [verifiedFilter, setVerifiedFilter] = useState("all");

  useEffect(() => {
    setApiInput(authApiUrl || "");
  }, [authApiUrl]);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (verifiedFilter !== "all") params.set("verified", verifiedFilter);
      const headers = adminKey.trim() ? { "X-Admin-Key": adminKey.trim() } : {};
      const data = await apiFetch(`/api/auth/users?${params.toString()}`, { headers });
      setUsers(data.users || []);
      setStats(data.stats || { total: 0, verified: 0, unverified: 0, recent24h: 0 });
      setDbMeta(data.db || null);
    } catch (err) {
      setError(err.message || "Unable to fetch registered users.");
    } finally {
      setLoading(false);
    }
  }, [apiFetch, query, verifiedFilter, adminKey]);

  useEffect(() => {
    if (adminKey.trim() || user?.role === "admin") {
      fetchUsers();
    }
  }, [adminKey, user?.role, fetchUsers]);

  const handleSaveAdminKey = (e) => {
    e.preventDefault();
    try {
      sessionStorage.setItem(ADMIN_KEY_STORAGE, adminKey.trim());
    } catch {}
    fetchUsers();
  };

  const handleDeleteUser = async (id, email) => {
    if (!window.confirm(`Remove user ${email} from the registered database?`)) return;
    try {
      const headers = adminKey.trim() ? { "X-Admin-Key": adminKey.trim() } : {};
      await apiFetch(`/api/auth/users?id=${encodeURIComponent(id)}`, { method: "DELETE", headers });
      toast.success(`Removed ${email}`);
      fetchUsers();
    } catch (err) {
      toast.error(err.message || "Failed to delete user");
    }
  };

  const handleExportCsv = () => {
    if (!users.length) {
      toast.info("No users to export");
      return;
    }
    const headers = ["id", "name", "email", "role", "emailVerified", "loginCount", "createdAt", "lastLoginAt"];
    const escapeCsv = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const rows = [headers.join(","), ...users.map((u) => headers.map((h) => escapeCsv(u[h])).join(","))];
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `liquiditylens-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#06080C] text-slate-200" data-testid="users-db-page">
      <Header />
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-28 sm:px-6 lg:px-8">
        {/* Top Banner */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.24em] text-amber-500">
              Account Infrastructure · Registered Users DB
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold text-white">Registered Users Database</h1>
            <p className="mt-1 text-sm text-slate-400">
              Inspect verified accounts, Resend email delivery readiness, and export your registered user directory.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            {!isAuthenticated && (
              <button
                onClick={() => openAuthModal("login")}
                className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 font-mono text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
              >
                Sign In
              </button>
            )}
            <button
              onClick={handleExportCsv}
              data-testid="export-users-csv"
              className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#0B0F17] px-3.5 py-2 font-mono text-xs font-semibold text-slate-200 hover:border-amber-500/40 hover:text-amber-300"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          </div>
        </div>

        {/* Vercel API & Infrastructure Health Bar */}
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          <div className="panel-glass rounded-2xl p-4 lg:col-span-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-slate-400">
                <Server className="h-3.5 w-3.5 text-amber-400" /> Auth &amp; Resend API URL (Vercel / FastAPI)
              </span>
              {backendStatus?.ok ? (
                <span className="flex items-center gap-1 font-mono text-[11px] text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Online ({backendStatus.service})
                </span>
              ) : (
                <span className="flex items-center gap-1 font-mono text-[11px] text-rose-400">
                  <XCircle className="h-3.5 w-3.5" /> Disconnected
                </span>
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <input
                type="url"
                value={apiInput}
                onChange={(e) => setApiInput(e.target.value)}
                placeholder="https://your-vercel-api.vercel.app (or http://localhost:8000)"
                className="min-w-[240px] flex-1 rounded-xl border border-white/10 bg-[#06080C] px-3 py-2 font-mono text-xs text-white outline-none focus:border-amber-500/60"
              />
              <button
                type="button"
                onClick={() => {
                  setAuthApiUrl(apiInput);
                  setTimeout(checkHealth, 60);
                  toast.success("Auth API URL saved");
                }}
                className="rounded-xl bg-amber-500 px-4 py-2 font-mono text-xs font-semibold text-black hover:bg-amber-400"
              >
                Connect
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-3 font-mono text-[11px]">
              <span className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1">
                <Database className="h-3.5 w-3.5 text-cyan-400" />
                DB: {backendStatus?.db?.provider || dbMeta?.provider || "not configured"}{" "}
                {backendStatus?.db?.connected ? "(connected)" : ""}
              </span>
              <span className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1">
                <Mail className="h-3.5 w-3.5 text-amber-400" />
                {backendStatus?.smtp?.configured
                  ? `SMTP: ${backendStatus.smtp.user} (ready)`
                  : backendStatus?.resend?.configured
                  ? `Resend: configured (${backendStatus.resend.from})`
                  : "Email: not configured"}
              </span>
            </div>
          </div>

          {/* Admin Key Unlock Box */}
          <form onSubmit={handleSaveAdminKey} className="panel-glass rounded-2xl p-4 space-y-2.5">
            <label className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-slate-400">
              <KeyRound className="h-3.5 w-3.5 text-amber-400" /> Admin Key (`X-Admin-Key`)
            </label>
            <input
              type="password"
              data-testid="admin-key-input"
              value={adminKey}
              onChange={(e) => setAdminKey(e.target.value)}
              placeholder="Enter ADMIN_API_KEY"
              className="w-full rounded-xl border border-white/10 bg-[#06080C] px-3 py-2 font-mono text-xs text-white outline-none focus:border-amber-500/60"
            />
            <button
              type="submit"
              data-testid="unlock-users-db-btn"
              className="w-full rounded-xl border border-amber-500/40 bg-amber-500/15 py-2 font-mono text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
            >
              Load Registered Users
            </button>
          </form>
        </div>

        {/* Summary Stats */}
        <div className="mt-6 grid gap-3 sm:grid-cols-4">
          {[
            { label: "Total Registered", val: stats.total, icon: Users, color: "text-white" },
            { label: "Email Verified", val: stats.verified, icon: ShieldCheck, color: "text-emerald-400" },
            { label: "Pending Verification", val: stats.unverified, icon: Clock, color: "text-amber-400" },
            { label: "Last 24 Hours", val: stats.recent24h, icon: Mail, color: "text-cyan-400" },
          ].map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.label} className="panel-glass rounded-2xl p-4">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  <span>{c.label}</span>
                  <Icon className={`h-4 w-4 ${c.color}`} />
                </div>
                <p className={`mt-2 font-display text-2xl font-bold ${c.color}`}>{c.val}</p>
              </div>
            );
          })}
        </div>

        {/* Search & Filter */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search registered users by name or email..."
              className="w-full rounded-xl border border-white/10 bg-[#0B0F17] py-2 pl-9 pr-3 text-sm text-white outline-none focus:border-amber-500/60"
            />
          </div>
          <div className="flex rounded-xl border border-white/10 bg-[#0B0F17] p-1 font-mono text-xs">
            {["all", "verified", "unverified"].map((f) => (
              <button
                key={f}
                onClick={() => setVerifiedFilter(f)}
                className={`rounded-lg px-3 py-1 capitalize transition-colors ${
                  verifiedFilter === f ? "bg-amber-500/20 text-amber-300" : "text-slate-400 hover:text-white"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <button
            onClick={fetchUsers}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0B0F17] px-3.5 py-2 font-mono text-xs text-slate-300 hover:border-amber-500/40"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
            {error}
          </div>
        )}

        {/* Registered Users Table */}
        <div className="panel-glass mt-4 overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.08] bg-[#080B12] font-mono text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Logins</th>
                  <th className="px-4 py-3">Registered</th>
                  <th className="px-4 py-3">Last Login</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center font-mono text-xs text-slate-500">
                      {loading
                        ? "Loading registered users..."
                        : "No registered users loaded yet. Enter your Admin Key (or sign in with ADMIN_EMAIL) and click Load Registered Users."}
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-medium text-white">{u.name}</td>
                      <td className="px-4 py-3 font-mono text-slate-300">{u.email}</td>
                      <td className="px-4 py-3">
                        {u.emailVerified ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                            <ShieldCheck className="h-3 w-3" /> Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                            <Clock className="h-3 w-3" /> Pending
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono uppercase text-[10px] text-slate-400">{u.role}</td>
                      <td className="px-4 py-3 font-mono text-slate-300">{u.loginCount}</td>
                      <td className="px-4 py-3 font-mono text-slate-400">
                        {u.createdAt ? new Date(u.createdAt).toLocaleString() : "—"}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-400">
                        {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : "Never"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => handleDeleteUser(u.id, u.email)}
                          title="Delete user"
                          className="rounded-lg border border-white/10 p-1.5 text-slate-400 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
