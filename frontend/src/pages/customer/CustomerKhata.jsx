import { useEffect, useState } from "react";
import { api, formatRs } from "../../lib/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import Card from "../../components/ui/Card.jsx";
import StatusBadge from "../../components/ui/StatusBadge.jsx";
import LoadingState from "../../components/ui/LoadingState.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";

function fmtDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" });
}

export default function CustomerKhata() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const res = await api("/khata/me");
      setData(res);
    } catch (e) {
      setError(e.message || "Unable to load khata.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(() => load({ silent: true }), 10000);
    return () => clearInterval(timer);
  }, []);

  const khata = data?.khata;
  const transactions = data?.transactions || [];
  const balance = khata?.balance ?? 0;
  const khataNumber = khata?.khataNumber;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-accent text-xs font-semibold tracking-[0.2em] uppercase">My Account</p>
          <h1 className="text-2xl font-bold text-ink mt-1">My Khata</h1>
          <p className="text-sm text-muted mt-1">Your digital ledger balance and recent transactions.</p>
        </div>
        <div className="flex items-center gap-4 no-print">
          <button onClick={() => load()} className="text-sm text-accent font-medium hover:text-accent-hover">Refresh</button>
          <button onClick={() => window.print()} className="text-sm text-accent font-medium hover:text-accent-hover">Print / Save PDF</button>
        </div>
      </div>

      {error && <div className="rounded-xl border border-[#F0D2D6] bg-danger-soft px-4 py-3 text-sm text-danger flex justify-between gap-3"><span>{error}</span><button onClick={() => load()} className="underline font-semibold">Retry</button></div>}
      {error && !loading && !data && <ErrorState title="Unable to load khata" message={error} onRetry={() => load()} />}

      {loading ? (
        <LoadingState label="Loading your khata..." />
      ) : (
        <div className="invoice-print-area space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="bg-charcoal text-white border-charcoal">
              <p className="text-xs font-semibold tracking-wide uppercase text-white/55">Current Balance</p>
              <p className={`mt-2 text-3xl font-bold ${balance < 0 ? "text-red-300" : "text-gold"}`}>{formatRs(balance)}</p>
              <p className="mt-3 text-xs text-white/55">Available in your khata account</p>
            </Card>
            <Card>
              <p className="text-xs font-semibold tracking-wide uppercase text-muted">Khata Number</p>
              <p className="mt-2 text-2xl font-bold text-ink">{khataNumber ? `#${khataNumber}` : "Not assigned"}</p>
              <p className="mt-3 text-xs text-muted">{khataNumber ? "Linked to your account" : "Will be assigned on approval"}</p>
            </Card>
            <Card>
              <p className="text-xs font-semibold tracking-wide uppercase text-muted">Account</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <StatusBadge status={user?.status || "approved"} />
                {khata?.khataActive && <StatusBadge status="active" label="Khata Active" />}
                {khata?.dueDate && <StatusBadge status={khata.dueStatus} label={khata.dueStatus === "overdue" ? "Overdue" : khata.dueStatus === "due_soon" ? "Due soon" : "Clear"} />}
              </div>
              <p className="mt-3 text-xs text-muted truncate">{user?.name} · {user?.phone || "No phone"}</p>
              {khata?.dueDate && <p className="mt-2 text-xs text-muted">Due date: {String(khata.dueDate).slice(0, 10)}</p>}
            </Card>
          </div>

          <Card padded={false}>
            <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-ink">Recent transactions</h2>
                <p className="text-xs text-muted mt-1">Latest khata activity on your account.</p>
              </div>
              <span className="text-xs text-muted">{transactions.length} record{transactions.length === 1 ? "" : "s"}</span>
            </div>
            {transactions.length === 0 ? (
              <div className="p-6">
                <EmptyState title="No transactions yet" description="Your khata credits and debits will appear here." />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-cream">
                    <tr className="text-left text-xs text-muted uppercase tracking-wider">
                      <th className="px-6 py-3 font-semibold">Date</th>
                      <th className="px-6 py-3 font-semibold">Type</th>
                      <th className="px-6 py-3 font-semibold">Amount</th>
                      <th className="px-6 py-3 font-semibold">Previous</th>
                      <th className="px-6 py-3 font-semibold">Balance After</th>
                      <th className="px-6 py-3 font-semibold">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {transactions.map((t) => (
                      <tr key={t.id} className="hover:bg-cream/40">
                        <td className="px-6 py-3 text-muted whitespace-nowrap">{fmtDate(t.createdAt)}</td>
                        <td className="px-6 py-3"><StatusBadge status={t.type} label={t.type} /></td>
                        <td className={`px-6 py-3 font-semibold whitespace-nowrap ${t.type === "credit" ? "text-success" : "text-danger"}`}>
                          {t.type === "credit" ? "+" : "-"}{formatRs(t.amount)}
                        </td>
                        <td className="px-6 py-3 text-muted whitespace-nowrap">{formatRs(t.previousBalance)}</td>
                        <td className="px-6 py-3 text-ink whitespace-nowrap">{formatRs(t.newBalance ?? t.balanceAfter)}</td>
                        <td className="px-6 py-3 text-muted">{t.note || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <div className="rounded-xl border border-[#ECDCA8] bg-gold-soft px-4 py-3 text-sm text-[#7A5A14]">
            Khata is a trust-based account managed by Lahori Bites. For top-ups or corrections, please contact the counter.
          </div>
        </div>
      )}
    </div>
  );
}
