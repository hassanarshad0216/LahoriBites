import { useEffect, useState } from "react";
import { api, formatRs } from "../../lib/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import Card from "../../components/ui/Card.jsx";
import Button from "../../components/ui/Button.jsx";
import StatusBadge from "../../components/ui/StatusBadge.jsx";
import LoadingState from "../../components/ui/LoadingState.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";

function fmt_date(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" });
}

function items_label(items) {
  if (!items || items.length === 0) return "-";
  return items.map((i) => `${i.name} x${i.quantity}${i.unitPricePKR ? ` @${i.unitPricePKR}` : ""}`).join(", ");
}

export default function AdminQR() {
  const { refresh } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status_filter, setStatusFilter] = useState("all");
  const [action_id, setActionId] = useState(null);

  const load = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const res = await api(`/admin/qr${status_filter === "all" ? "" : `?status=${status_filter}`}`);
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
  }, [status_filter]);

  const update_status = async (id, status) => {
    setActionId(id);
    setError("");
    try {
      const res = await api(`/admin/qr/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setTransactions((prev) => prev.map((transaction) => (transaction.id === id ? res.transaction : transaction)));
      if (status === "verified" && res.transaction?.customerId) await refresh();
    } catch (err) {
      setError(err.message || "Unable to update transaction.");
    } finally {
      setActionId(null);
    }
  };

  const shown = status_filter === "all" ? transactions : transactions.filter((transaction) => transaction.status === status_filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">QR Transactions</h1>
          <p className="text-sm text-muted mt-1">QR khata charges (from admin "Charge / QR" or customer scan confirmation) and any manual submissions.</p>
        </div>
        <button onClick={() => load()} className="text-sm text-accent font-medium hover:text-accent-hover">Refresh</button>
      </div>

      <Card padded={false}>
        <div className="px-6 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {["all", "pending", "verified", "rejected", "cancelled"].map((status) => (
              <button key={status} onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize border ${status_filter === status ? "bg-charcoal text-white border-charcoal" : "bg-white text-muted border-border hover:text-ink"}`}>
                {status}
              </button>
            ))}
          </div>
          <span className="text-xs text-muted">{shown.length} record{shown.length === 1 ? "" : "s"}</span>
        </div>

        {error && <div className="m-6 rounded-xl border border-[#F0D2D6] bg-danger-soft px-4 py-3 text-sm text-danger flex justify-between gap-3"><span>{error}</span><button onClick={() => load()} className="underline font-semibold">Retry</button></div>}
        {error && !loading && transactions.length === 0 && <div className="p-6"><ErrorState title="Unable to load QR transactions" message={error} onRetry={() => load()} /></div>}
        {loading ? <LoadingState label="Loading QR transactions..." /> : shown.length === 0 ? (
          <div className="p-6"><EmptyState title="No QR transactions" description="QR charges and submissions will appear here." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[980px]">
              <thead className="bg-cream">
                <tr className="text-left text-xs text-muted uppercase tracking-wider">
                  <th className="px-4 py-3 font-semibold">Reference</th>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Items / Note</th>
                  <th className="px-4 py-3 font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-white">
                {shown.map((transaction) => (
                  <tr key={transaction.id} className="hover:bg-cream/40 align-top">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink">{transaction.referenceId}</div>
                      <div className="text-[11px] text-muted mt-0.5 capitalize">{transaction.kind} · {transaction.method}</div>
                    </td>
                    <td className="px-4 py-3 text-muted">
                      <div className="text-ink font-medium">{transaction.customer?.name || "-"}</div>
                      <div className="text-[11px]">{transaction.customer?.khataNumber ? `#${transaction.customer.khataNumber}` : ""}</div>
                    </td>
                    <td className="px-4 py-3 text-muted max-w-[320px]">
                      <div className="text-xs text-ink">{items_label(transaction.items)}</div>
                      {transaction.note && <div className="text-[11px] mt-1">{transaction.note}</div>}
                    </td>
                    <td className="px-4 py-3 font-semibold text-ink whitespace-nowrap">{formatRs(transaction.amountPKR)}</td>
                    <td className="px-4 py-3"><StatusBadge status={transaction.status} /></td>
                    <td className="px-4 py-3 text-muted whitespace-nowrap">{fmt_date(transaction.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        {transaction.status === "pending" ? (
                          <>
                            <Button size="sm" onClick={() => update_status(transaction.id, "verified")} disabled={action_id === transaction.id}>Verify</Button>
                            <Button size="sm" variant="outline" onClick={() => update_status(transaction.id, "rejected")} disabled={action_id === transaction.id}>Reject</Button>
                          </>
                        ) : (
                          <span className="text-xs text-muted">Processed</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
