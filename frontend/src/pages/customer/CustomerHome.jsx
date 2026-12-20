import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import { api, formatRs } from "../../lib/api.js";
import Card from "../../components/ui/Card.jsx";
import StatusBadge from "../../components/ui/StatusBadge.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import LoadingState from "../../components/ui/LoadingState.jsx";
import { Link } from "react-router-dom";

function fmtDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" });
}

export default function CustomerHome() {
  const { user } = useAuth();
  const [khataData, setKhataData] = useState(null);
  const [messData, setMessData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [khata_result, mess_result] = await Promise.all([api("/khata/me"), api("/mess/me")]);
      setKhataData(khata_result);
      setMessData(mess_result);
    } catch (err) {
      setError(err.message || "Unable to load your account summary.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const khata = khataData?.khata || user?.khata;
  const balance = khata?.currentBalance ?? khata?.balance ?? 0;
  const khataNumber = khata?.khataId || (khata?.khataNumber ? `#${khata.khataNumber}` : (user?.khataNumber ? `#${user.khataNumber}` : null));
  const transactions = khataData?.transactions || [];
  const mess = messData?.schedule || null;
  const mess_status = mess?.status || (user?.messMember ? "opted_in" : "opted_out");

  return (
    <div className="space-y-6">
      <div className="bg-charcoal text-white rounded-2xl p-6 sm:p-8 relative overflow-hidden">
        <div className="absolute right-0 top-0 w-64 h-64 rounded-full bg-accent/10 -translate-y-1/2 translate-x-1/3" />
        <div className="absolute right-24 bottom-0 w-32 h-32 rounded-full bg-gold/10 translate-y-1/2" />
        <div className="relative">
          <p className="text-gold text-xs font-semibold tracking-[0.2em] uppercase">Lahori Bites</p>
          <h1 className="text-2xl sm:text-3xl font-bold mt-2">Welcome, {user?.name?.split(" ")[0]}!</h1>
          <p className="text-white/65 mt-2 max-w-xl text-sm sm:text-base">
            Good to see you. Explore the menu, manage your khata, and keep track of your meals in one place.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/customer/menu" className="inline-flex items-center px-5 py-2.5 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent-hover transition-colors">
              Explore Menu
            </Link>
            <Link to="/customer/khata" className="inline-flex items-center px-5 py-2.5 rounded-xl bg-white/10 text-white text-sm font-semibold hover:bg-white/15 transition-colors border border-white/10">
              View My Khata
            </Link>
          </div>
        </div>
      </div>

      {error && !loading ? (
        <Card><ErrorState title="Unable to load account summary" message={error} onRetry={load} /></Card>
      ) : loading ? (
        <Card><LoadingState label="Loading account summary..." /></Card>
      ) : (
      <>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <p className="text-xs font-semibold tracking-wide uppercase text-muted">Khata Balance</p>
          <p className="mt-2 text-2xl font-bold text-ink">{khataNumber ? formatRs(balance) : "Not active"}</p>
          <p className="mt-2 text-xs text-muted">{khataNumber ? `Khata ID: ${khataNumber}` : "Ask admin to activate khata"}</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold tracking-wide uppercase text-muted">Account Status</p>
          <div className="mt-3"><StatusBadge status={user?.status || "approved"} /></div>
          <p className="mt-3 text-xs text-muted">Your account is approved.</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold tracking-wide uppercase text-muted">Mess Membership</p>
          <div className="mt-3"><StatusBadge status={mess_status} /></div>
          <p className="mt-2 text-xs text-muted">{mess_status === "opted_in" ? `Next serving: ${mess?.nextServingDate || "—"}` : mess_status === "paused" ? "Your mess is paused for upcoming days." : "Join a mess plan from the Mess page."}</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold tracking-wide uppercase text-muted">Total Spent (Khata)</p>
          <p className="mt-2 text-2xl font-bold text-ink">{formatRs(khata?.totalSpent ?? 0)}</p>
          <p className="mt-2 text-xs text-muted">Tracked from your khata ledger.</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2" padded={false}>
          <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-ink">My Khata</h2>
              <p className="text-sm text-muted mt-1">Read-only view of your khata balance and recent transactions.</p>
            </div>
            <Link to="/customer/khata" className="text-sm text-accent font-medium hover:text-accent-hover">View all</Link>
          </div>
          <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-border bg-cream/40">
            <div>
              <p className="text-xs text-muted uppercase tracking-wider">Khata #</p>
              <p className="mt-1 text-sm font-semibold text-ink">{khataNumber || "Not assigned"}</p>
            </div>
            <div>
              <p className="text-xs text-muted uppercase tracking-wider">Current Balance</p>
              <p className="mt-1 text-sm font-semibold text-ink">{formatRs(balance)}</p>
            </div>
            <div>
              <p className="text-xs text-muted uppercase tracking-wider">Status</p>
              <div className="mt-1 flex flex-wrap gap-2">
                <StatusBadge status={khataNumber ? "active" : "inactive"} label={khataNumber ? "Active" : "Inactive"} />
                {khata?.dueDate && <StatusBadge status={khata?.dueStatus} />}
              </div>
            </div>
          </div>
          {transactions.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-muted">No recent transactions yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-white">
                  <tr className="text-left text-xs text-muted uppercase tracking-wider border-b border-border">
                    <th className="px-6 py-3 font-semibold">Date</th>
                    <th className="px-6 py-3 font-semibold">Type</th>
                    <th className="px-6 py-3 font-semibold">Amount</th>
                    <th className="px-6 py-3 font-semibold">Balance</th>
                    <th className="px-6 py-3 font-semibold">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {transactions.slice(0, 5).map((t) => (
                    <tr key={t.id}>
                      <td className="px-6 py-3 text-muted whitespace-nowrap">{fmtDate(t.createdAt)}</td>
                      <td className="px-6 py-3"><StatusBadge status={t.type} /></td>
                      <td className={`px-6 py-3 font-medium ${t.type === "credit" ? "text-success" : "text-danger"}`}>
                        {t.type === "credit" ? "+" : "-"}{formatRs(t.amount)}
                      </td>
                      <td className="px-6 py-3 text-ink">{formatRs(t.newBalance ?? t.balanceAfter)}</td>
                      <td className="px-6 py-3 text-muted">{t.note || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="bg-gradient-to-br from-white to-cream">
          <h2 className="text-base font-semibold text-ink">Your Account</h2>
          <p className="text-sm text-muted mt-1">Signed-in customer details.</p>
          <div className="mt-5 space-y-4">
            <div className="flex justify-between gap-4 text-sm"><span className="text-muted">Name</span><span className="font-medium text-ink text-right">{user?.name}</span></div>
            <div className="flex justify-between gap-4 text-sm"><span className="text-muted">Email</span><span className="font-medium text-ink text-right break-all">{user?.email}</span></div>
            <div className="flex justify-between gap-4 text-sm"><span className="text-muted">Phone</span><span className="font-medium text-ink">{user?.phone || "—"}</span></div>
            <div className="flex justify-between gap-4 text-sm"><span className="text-muted">Khata ID</span><span className="font-medium text-ink">{khataNumber || "—"}</span></div>
          </div>
        </Card>
      </div>
      </>
      )}
    </div>
  );
}
