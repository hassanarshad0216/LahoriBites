import { useEffect, useMemo, useState } from "react";
import { api, formatRs } from "../../lib/api.js";
import Card from "../../components/ui/Card.jsx";
import Button from "../../components/ui/Button.jsx";
import Input from "../../components/ui/Input.jsx";
import StatusBadge from "../../components/ui/StatusBadge.jsx";
import LoadingState from "../../components/ui/LoadingState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";

function fmt(v) { if (!v) return "-"; const d = new Date(v); return Number.isNaN(d.getTime()) ? "-" : d.toLocaleString("en-PK"); }

export default function AdminEasypaisa() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState({ pending: { count: 0, amount: 0 }, confirmed: { count: 0, amount: 0 }, failed: { count: 0, amount: 0 } });
  const [statusFilter, setStatusFilter] = useState("all");
  const [methodFilter, setMethodFilter] = useState("easypaisa");
  const [busyId, setBusyId] = useState("");

  const [form, setForm] = useState({ customerName: "", amountPKR: "", method: "easypaisa", reference: "", note: "", status: "pending" });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (methodFilter !== "all") params.set("method", methodFilter);
      const res = await api(`/admin/payments?${params.toString()}`);
      setPayments(res.payments || []);
      setSummary(res.summary || { pending: { count: 0, amount: 0 }, confirmed: { count: 0, amount: 0 }, failed: { count: 0, amount: 0 } });
    } catch (err) {
      setError(err.message || "Unable to load payments.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [statusFilter, methodFilter]);

  const review = async (id, action) => {
    setNotice(""); setActionError(""); setBusyId(id);
    try {
      const res = await api(`/admin/payments/${id}/review`, { method: "PATCH", body: JSON.stringify({ action }) });
      setNotice(res.message || "Updated.");
      await load();
    } catch (err) {
      setActionError(err.message || "Unable to update payment.");
    } finally {
      setBusyId("");
    }
  };

  const submitManual = async (e) => {
    e.preventDefault();
    setNotice(""); setActionError("");
    const amount = Number(form.amountPKR);
    if (!Number.isFinite(amount) || amount <= 0) { setActionError("Enter a valid amount."); return; }
    if (form.method !== "cash" && !form.reference.trim()) { setActionError("Reference/transaction ID is required for online payments."); return; }
    setSaving(true);
    try {
      const res = await api("/admin/payments", { method: "POST", body: JSON.stringify({ ...form, amountPKR: amount, reference: form.reference.trim(), note: form.note.trim(), customerName: form.customerName.trim() }) });
      setNotice(res.message || "Payment recorded.");
      setForm({ customerName: "", amountPKR: "", method: form.method, reference: "", note: "", status: "pending" });
      await load();
    } catch (err) {
      setActionError(err.message || "Unable to record payment.");
    } finally {
      setSaving(false);
    }
  };

  const counts = useMemo(() => summary, [summary]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-accent text-xs font-semibold tracking-[0.2em] uppercase">Payments</p>
        <h1 className="text-2xl font-bold text-ink mt-1">Easypaisa & Online Payments</h1>
        <p className="text-sm text-muted mt-1">Review and confirm Easypaisa/online payments. Customer top-up and mess online payments appear here automatically.</p>
      </div>

      {notice && <div className="rounded-xl border border-[#CBE6D9] bg-success-soft px-4 py-3 text-sm text-success">{notice}</div>}
      {actionError && <div className="rounded-xl border border-[#F0D2D6] bg-danger-soft px-4 py-3 text-sm text-danger">{actionError}</div>}
      {error && <ErrorState title="Unable to load payments" message={error} onRetry={load} />}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="bg-white">
          <p className="text-xs text-muted uppercase tracking-wider">Pending</p>
          <p className="text-2xl font-bold text-ink mt-2">{counts.pending.count}</p>
          <p className="text-xs text-muted mt-1">{formatRs(counts.pending.amount)} to confirm</p>
        </Card>
        <Card className="bg-white">
          <p className="text-xs text-muted uppercase tracking-wider">Confirmed</p>
          <p className="text-2xl font-bold text-success mt-2">{counts.confirmed.count}</p>
          <p className="text-xs text-muted mt-1">{formatRs(counts.confirmed.amount)} received</p>
        </Card>
        <Card className="bg-white">
          <p className="text-xs text-muted uppercase tracking-wider">Failed / Rejected</p>
          <p className="text-2xl font-bold text-danger mt-2">{counts.failed.count}</p>
          <p className="text-xs text-muted mt-1">{formatRs(counts.failed.amount)}</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-ink">Payment Transactions</h2>
              <p className="text-xs text-muted mt-1">Confirm when money is received in your account.</p>
            </div>
            <div className="flex gap-2">
              <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} className="rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink">
                <option value="easypaisa">Easypaisa</option>
                <option value="jazzcash">JazzCash</option>
                <option value="bank">Bank</option>
                <option value="card">Card</option>
                <option value="cash">Cash</option>
                <option value="all">All methods</option>
              </select>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink">
                <option value="all">All statuses</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="failed">Failed</option>
              </select>
            </div>
          </div>

          {loading ? <LoadingState label="Loading payments..." /> : payments.length === 0 ? (
            <EmptyState title="No payments found" description="Online payments from customers will appear here for confirmation." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted">
                    <th className="py-3 pr-4 font-semibold">Customer</th>
                    <th className="py-3 pr-4 font-semibold">Amount</th>
                    <th className="py-3 pr-4 font-semibold">Method</th>
                    <th className="py-3 pr-4 font-semibold">Reference</th>
                    <th className="py-3 pr-4 font-semibold">Source</th>
                    <th className="py-3 pr-4 font-semibold">Status</th>
                    <th className="py-3 pr-4 font-semibold">Date</th>
                    <th className="py-3 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => {
                    const busy = busyId === p.id;
                    return (
                      <tr key={p.id} className="border-b border-border/60 align-top">
                        <td className="py-3 pr-4">
                          <p className="font-medium text-ink">{p.customer?.name || "Walk-in / Manual"}</p>
                          <p className="text-xs text-muted">{p.customer?.khataNumber ? `#${p.customer.khataNumber}` : (p.customer?.phone || "-")}</p>
                          {p.note && <p className="text-xs text-muted mt-1 max-w-[220px]">{p.note}</p>}
                        </td>
                        <td className="py-3 pr-4 font-semibold text-ink">{formatRs(p.amountPKR)}</td>
                        <td className="py-3 pr-4"><span className="capitalize text-muted">{p.method}</span></td>
                        <td className="py-3 pr-4 text-muted break-all max-w-[180px]">{p.reference || "-"}</td>
                        <td className="py-3 pr-4"><span className="text-xs px-2 py-1 rounded-full bg-cream text-muted capitalize">{p.source}</span></td>
                        <td className="py-3 pr-4"><StatusBadge status={p.status === "confirmed" ? "completed" : p.status === "pending" ? "pending" : "cancelled"} label={p.status} /></td>
                        <td className="py-3 pr-4 text-muted whitespace-nowrap">{fmt(p.createdAt)}</td>
                        <td className="py-3">
                          {p.status === "pending" ? (
                            <div className="flex gap-2">
                              <Button size="sm" disabled={busy} onClick={() => review(p.id, "confirm")}>Confirm</Button>
                              <Button size="sm" variant="ghost" disabled={busy} onClick={() => review(p.id, "fail")}>Fail</Button>
                            </div>
                          ) : <span className="text-xs text-muted">{p.reviewedAt ? `Reviewed ${fmt(p.reviewedAt)}` : "-"}</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-ink">Record Manual Payment</h2>
          <p className="text-xs text-muted mt-1">Log a received Easypaisa/cash payment manually.</p>
          <form onSubmit={submitManual} className="mt-5 space-y-4">
            <Input label="Customer name (optional)" value={form.customerName} onChange={(e) => setForm((f) => ({ ...f, customerName: e.target.value }))} placeholder="Walk-in / name" />
            <Input label="Amount (Rs.)" type="number" min="1" value={form.amountPKR} onChange={(e) => setForm((f) => ({ ...f, amountPKR: e.target.value }))} placeholder="0" />
            <label className="block">
              <span className="block text-sm font-medium text-ink mb-1.5">Method</span>
              <select value={form.method} onChange={(e) => setForm((f) => ({ ...f, method: e.target.value }))} className="w-full rounded-xl border border-border px-4 py-3 text-sm bg-white outline-none focus:border-accent">
                <option value="easypaisa">Easypaisa</option>
                <option value="jazzcash">JazzCash</option>
                <option value="bank">Bank transfer</option>
                <option value="card">Card</option>
                <option value="cash">Cash</option>
              </select>
            </label>
            <Input label={form.method === "cash" ? "Reference (optional)" : "Transaction ID / Reference"} value={form.reference} onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))} placeholder={form.method === "cash" ? "Optional" : "e.g. 1234567890"} />
            <Input label="Note (optional)" value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} placeholder="Any note" />
            <label className="block">
              <span className="block text-sm font-medium text-ink mb-1.5">Status</span>
              <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))} className="w-full rounded-xl border border-border px-4 py-3 text-sm bg-white outline-none focus:border-accent">
                <option value="pending">Pending (needs confirmation)</option>
                <option value="confirmed">Confirmed (received)</option>
                <option value="failed">Failed</option>
              </select>
            </label>
            <Button type="submit" disabled={saving} className="w-full">{saving ? "Saving..." : "Record payment"}</Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
