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

function fmt_date(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" });
}

const blank_form = { referenceId: "", amountPKR: "", kind: "payment", method: "khata", note: "" };

export default function CustomerQR() {
  const { refresh } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(blank_form);
  const [form_error, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [duplicate_notice, setDuplicateNotice] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const res = await api("/qr/me");
      setTransactions(res.transactions || []);
    } catch (err) {
      setError(err.message || "Unable to load QR transactions.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(() => load({ silent: true }), 5000);
    return () => clearInterval(timer);
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setFormError("");
    setNotice("");
    setDuplicateNotice("");
    const amount = Number(form.amountPKR);
    const reference = form.referenceId.trim().toUpperCase();
    if (!reference) {
      setFormError("Enter the transaction reference ID from the counter QR.");
      return;
    }
    if (!/^[A-Z0-9_-]+$/.test(reference)) {
      setFormError("Reference ID may only contain letters, numbers, dashes and underscores.");
      return;
    }
    if (!Number.isFinite(amount) || amount < 0) {
      setFormError("Enter a valid amount of 0 or greater.");
      return;
    }
    setSaving(true);
    try {
      const res = await api("/qr/transactions", {
        method: "POST",
        body: JSON.stringify({ ...form, referenceId: reference, amountPKR: amount }),
      });
      if (res.duplicate) {
        setDuplicateNotice("This reference ID was already used. No duplicate transaction was created.");
      } else {
        setNotice("Submitted. The admin will verify this transaction shortly.");
      }
      setForm(blank_form);
      await load();
      await refresh();
    } catch (err) {
      setFormError(err.message || "Unable to submit QR transaction.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-accent text-xs font-semibold tracking-[0.2em] uppercase">Quick payment</p>
        <h1 className="text-2xl font-bold text-ink mt-1">QR Transactions</h1>
        <p className="text-sm text-muted mt-1">Submit the reference ID shown after scanning the counter QR. Duplicate IDs are ignored.</p>
      </div>

      {notice && <div className="rounded-xl border border-[#CBE6D9] bg-success-soft px-4 py-3 text-sm text-success">{notice}</div>}
      {duplicate_notice && <div className="rounded-xl border border-[#ECDCA8] bg-gold-soft px-4 py-3 text-sm text-[#7A5A14]">{duplicate_notice}</div>}
      {error && <div className="rounded-xl border border-[#F0D2D6] bg-danger-soft px-4 py-3 text-sm text-danger flex justify-between gap-3"><span>{error}</span><button onClick={() => load()} className="underline font-semibold">Retry</button></div>}
      {error && !loading && transactions.length === 0 && <ErrorState title="Unable to load QR history" message={error} onRetry={() => load()} />}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <h2 className="text-base font-semibold text-ink">Submit a QR reference</h2>
          <p className="text-xs text-muted mt-1">Your khata is debited only after admin verification.</p>
          <form onSubmit={submit} className="mt-5 space-y-4">
            <Input label="Transaction reference ID" placeholder="e.g. QR-2026-1001" value={form.referenceId} onChange={(event) => setForm((prev) => ({ ...prev, referenceId: event.target.value }))} />
            <Input label="Amount (Rs.)" type="number" min="0" step="1" placeholder="0" value={form.amountPKR} onChange={(event) => setForm((prev) => ({ ...prev, amountPKR: event.target.value }))} />
            <div className="grid grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-sm font-medium text-ink mb-1.5">Kind</span>
                <select value={form.kind} onChange={(event) => setForm((prev) => ({ ...prev, kind: event.target.value }))} className="w-full rounded-xl border border-border px-4 py-3 text-sm bg-white outline-none focus:border-accent">
                  <option value="payment">Payment</option>
                  <option value="order">Order</option>
                </select>
              </label>
              <label className="block">
                <span className="block text-sm font-medium text-ink mb-1.5">Method</span>
                <select value={form.method} onChange={(event) => setForm((prev) => ({ ...prev, method: event.target.value }))} className="w-full rounded-xl border border-border px-4 py-3 text-sm bg-white outline-none focus:border-accent">
                  <option value="khata">Khata</option>
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                </select>
              </label>
            </div>
            <label className="block">
              <span className="block text-sm font-medium text-ink mb-1.5">Note (optional)</span>
              <textarea rows={2} value={form.note} onChange={(event) => setForm((prev) => ({ ...prev, note: event.target.value }))}
                className="w-full rounded-xl border border-border px-4 py-3 text-sm bg-white outline-none focus:border-accent resize-none" />
            </label>
            {form_error && <div className="rounded-lg border border-[#F0D2D6] bg-danger-soft px-3 py-2 text-xs text-danger">{form_error}</div>}
            <Button type="submit" className="w-full" disabled={saving}>{saving ? "Submitting..." : "Submit reference"}</Button>
          </form>
        </Card>

        <Card padded={false}>
          <div className="px-6 py-4 border-b border-border">
            <h2 className="text-base font-semibold text-ink">My submissions</h2>
            <p className="text-xs text-muted mt-1">Verification status updates here.</p>
          </div>
          {loading ? <LoadingState label="Loading submissions..." /> : transactions.length === 0 ? (
            <EmptyState title="No submissions yet" description="Submit a reference ID to get started." />
          ) : (
            <div className="divide-y divide-border">
              {transactions.map((transaction) => (
                <div key={transaction.id} className="px-6 py-4 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">{transaction.referenceId}</p>
                    <p className="text-xs text-muted mt-1">{fmt_date(transaction.createdAt)} · {transaction.kind} · {transaction.method}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-ink">{formatRs(transaction.amountPKR)}</p>
                    <div className="mt-1"><StatusBadge status={transaction.status} /></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
