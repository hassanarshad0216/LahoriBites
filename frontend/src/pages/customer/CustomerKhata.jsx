import { useEffect, useState } from "react";
import { api, formatRs } from "../../lib/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import Card from "../../components/ui/Card.jsx";
import Button from "../../components/ui/Button.jsx";
import Input from "../../components/ui/Input.jsx";
import StatusBadge from "../../components/ui/StatusBadge.jsx";
import LoadingState from "../../components/ui/LoadingState.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";

function fmtDate(d) {
  if (!d) return "-";
  return new Date(d).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" });
}

export default function CustomerKhata() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [topups, setTopups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [saving, setSaving] = useState(false);

  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("easypaisa");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");

  const load = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const [res, t] = await Promise.all([api("/khata/me"), api("/khata/topups")]);
      setData(res);
      setTopups(t.requests || []);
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
  const pendingTopup = topups.find((r) => r.status === "pending");

  const submitTopup = async (e) => {
    e.preventDefault();
    setActionError(""); setNotice("");
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) { setActionError("Enter a valid amount."); return; }
    if (method !== "cash" && !reference.trim()) { setActionError("Transaction/reference ID is required for online payment."); return; }
    setSaving(true);
    try {
      const res = await api("/khata/topups", { method: "POST", body: JSON.stringify({ amountPKR: amt, method, reference: reference.trim(), note: note.trim() }) });
      setNotice(res.message || "Top-up request sent.");
      setAmount(""); setReference(""); setNote("");
      await load({ silent: true });
    } catch (err) {
      setActionError(err.message || "Unable to send request.");
    } finally {
      setSaving(false);
    }
  };

  const cancelTopup = async (id) => {
    setActionError(""); setNotice(""); setSaving(true);
    try {
      const res = await api(`/khata/topups/${id}/cancel`, { method: "POST" });
      setNotice(res.message || "Request cancelled.");
      await load({ silent: true });
    } catch (err) {
      setActionError(err.message || "Unable to cancel request.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-accent text-xs font-semibold tracking-[0.2em] uppercase">My Account</p>
          <h1 className="text-2xl font-bold text-ink mt-1">My Khata</h1>
          <p className="text-sm text-muted mt-1">Your udhaar (credit) ledger - what you owe and payments you made.</p>
        </div>
        <div className="flex items-center gap-4 no-print">
          <button onClick={() => load()} className="text-sm text-accent font-medium hover:text-accent-hover">Refresh</button>
          <button onClick={() => window.print()} className="text-sm text-accent font-medium hover:text-accent-hover">Print / Save PDF</button>
        </div>
      </div>

      {error && <div className="rounded-xl border border-[#F0D2D6] bg-danger-soft px-4 py-3 text-sm text-danger flex justify-between gap-3"><span>{error}</span><button onClick={() => load()} className="underline font-semibold">Retry</button></div>}
      {notice && <div className="rounded-xl border border-[#CBE6D9] bg-success-soft px-4 py-3 text-sm text-success">{notice}</div>}
      {actionError && <div className="rounded-xl border border-[#F0D2D6] bg-danger-soft px-4 py-3 text-sm text-danger">{actionError}</div>}
      {error && !loading && !data && <ErrorState title="Unable to load khata" message={error} onRetry={() => load()} />}

      {loading ? (
        <LoadingState label="Loading your khata..." />
      ) : (
        <div className="invoice-print-area space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="bg-charcoal text-white border-charcoal">
              <p className="text-xs font-semibold tracking-wide uppercase text-white/55">Outstanding Udhaar</p>
              <p className={`mt-2 text-3xl font-bold ${balance > 0 ? "text-red-300" : "text-green-300"}`}>{formatRs(balance)}</p>
              <p className="mt-3 text-xs text-white/55">{balance > 0 ? "Amount you owe to Lahori Bites" : "No outstanding udhaar"}</p>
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
              <p className="mt-3 text-xs text-muted truncate">{user?.name} - {user?.phone || "No phone"}</p>
              {khata?.dueDate && <p className="mt-2 text-xs text-muted">Due date: {String(khata.dueDate).slice(0, 10)}</p>}
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 no-print">
            <Card>
              <h2 className="text-base font-semibold text-ink">Request Khata Top-up / Payment</h2>
              <p className="text-xs text-muted mt-1">Send a request to admin to add money to your account (reduce udhaar). Admin will confirm and approve.</p>
              {pendingTopup && (
                <div className="mt-4 rounded-xl border border-[#ECDCA8] bg-gold-soft px-4 py-3 text-sm text-[#7A5A14]">
                  You have a pending request of <b>{formatRs(pendingTopup.amountPKR)}</b> ({pendingTopup.method}). Wait for admin review.
                </div>
              )}
              <form onSubmit={submitTopup} className="mt-5 space-y-4">
                <Input label="Amount (Rs.)" type="number" min="1" step="1" placeholder="e.g. 500" value={amount} onChange={(e) => setAmount(e.target.value)} disabled={saving || !!pendingTopup} />
                <label className="block">
                  <span className="block text-sm font-medium text-ink mb-1.5">Payment method</span>
                  <select value={method} onChange={(e) => setMethod(e.target.value)} disabled={saving || !!pendingTopup}
                    className="w-full rounded-xl border border-border px-4 py-3 text-sm bg-white outline-none focus:border-accent">
                    <option value="easypaisa">Easypaisa (online)</option>
                    <option value="jazzcash">JazzCash (online)</option>
                    <option value="bank">Bank Transfer (online)</option>
                    <option value="card">Card (online)</option>
                    <option value="cash">Cash handover</option>
                  </select>
                </label>
                <Input label={method === "cash" ? "Reference (optional)" : "Transaction / Reference ID"} placeholder={method === "cash" ? "Optional note/ref" : "e.g. TXN123456"} value={reference} onChange={(e) => setReference(e.target.value)} disabled={saving || !!pendingTopup} />
                <Input label="Note (optional)" placeholder="Any note for admin" value={note} onChange={(e) => setNote(e.target.value)} disabled={saving || !!pendingTopup} />
                <Button type="submit" disabled={saving || !!pendingTopup}>{saving ? "Sending..." : "Send top-up request"}</Button>
                <p className="text-[11px] text-muted">
                  {method === "cash"
                    ? "Cash: amount will be added only after you hand over cash and admin confirms receipt."
                    : "Online: after you pay, admin will confirm the payment and then add the amount to your khata."}
                </p>
              </form>
            </Card>

            <Card>
              <h2 className="text-base font-semibold text-ink">My Top-up Requests</h2>
              <p className="text-xs text-muted mt-1">Status of your payment/top-up requests.</p>
              {topups.length === 0 ? (
                <div className="mt-4"><EmptyState title="No requests yet" description="Your top-up requests will appear here." /></div>
              ) : (
                <div className="mt-4 space-y-3">
                  {topups.map((r) => (
                    <div key={r.id} className="rounded-xl border border-border p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-ink">{formatRs(r.amountPKR)} <span className="text-muted font-normal">via {r.method}</span></p>
                          <p className="text-xs text-muted mt-1">{fmtDate(r.createdAt)}</p>
                          {r.reference && <p className="text-xs text-muted mt-1">Ref: {r.reference}</p>}
                          {r.method === "cash" && r.status === "pending" && (
                            <p className={`text-xs mt-1 ${r.cashReceived ? 'text-success' : 'text-[#7A5A14]'}`}>{r.cashReceived ? "Cash received by admin - awaiting approval." : "Cash not received by admin yet."}</p>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <StatusBadge status={r.status} />
                          {r.status === "pending" && <button onClick={() => cancelTopup(r.id)} disabled={saving} className="text-xs text-danger hover:underline disabled:opacity-50">Cancel</button>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <Card padded={false}>
            <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-ink">Recent transactions</h2>
                <p className="text-xs text-muted mt-1">Udhaar taken and payments received.</p>
              </div>
              <span className="text-xs text-muted">{transactions.length} record{transactions.length === 1 ? "" : "s"}</span>
            </div>
            {transactions.length === 0 ? (
              <div className="p-6">
                <EmptyState title="No transactions yet" description="Your udhaar and payments will appear here." />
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
                        <td className={`px-6 py-3 font-semibold whitespace-nowrap ${(t.type === "credit" || t.type === "payment") ? "text-success" : "text-danger"}`}>
                          {(t.type === "credit" || t.type === "payment") ? "-" : "+"}{formatRs(t.amount)}
                        </td>
                        <td className="px-6 py-3 text-muted whitespace-nowrap">{formatRs(t.previousBalance)}</td>
                        <td className="px-6 py-3 text-ink whitespace-nowrap">{formatRs(t.newBalance ?? t.balanceAfter)}</td>
                        <td className="px-6 py-3 text-muted">{t.note || "-"}</td>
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
