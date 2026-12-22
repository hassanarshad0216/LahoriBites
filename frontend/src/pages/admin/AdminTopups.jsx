import { useEffect, useState } from "react";
import { api, formatRs } from "../../lib/api.js";
import Card from "../../components/ui/Card.jsx";
import Button from "../../components/ui/Button.jsx";
import StatusBadge from "../../components/ui/StatusBadge.jsx";
import LoadingState from "../../components/ui/LoadingState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";

function fmt(v) { if (!v) return "-"; const d = new Date(v); return Number.isNaN(d.getTime()) ? "-" : d.toLocaleString("en-PK"); }

export default function AdminTopups() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [requests, setRequests] = useState([]);
  const [busyId, setBusyId] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api("/admin/topups");
      setRequests(res.requests || []);
    } catch (err) {
      setError(err.message || "Unable to load top-up requests.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const act = async (id, fn, successMsg) => {
    setActionError(""); setNotice(""); setBusyId(id);
    try {
      await fn();
      setNotice(successMsg);
      await load();
    } catch (err) {
      setActionError(err.message || "Action failed.");
    } finally {
      setBusyId("");
    }
  };

  const markCash = (id) => act(id, () => api(`/admin/topups/${id}/cash-received`, { method: "PATCH" }), "Cash marked as received.");
  const review = (id, action) => act(id, () => api(`/admin/topups/${id}/review`, { method: "PATCH", body: JSON.stringify({ action }) }), action === "approve" ? "Top-up approved and khata updated." : "Top-up rejected.");

  const pending = requests.filter((r) => r.status === "pending");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Top-up Requests</h1>
        <p className="text-sm text-muted mt-1">Customers request to add money (reduce udhaar). For cash, mark received before approving. For online, confirm then approve to credit khata.</p>
      </div>

      {notice && <div className="rounded-xl border border-[#CBE6D9] bg-success-soft px-4 py-3 text-sm text-success">{notice}</div>}
      {actionError && <div className="rounded-xl border border-[#F0D2D6] bg-danger-soft px-4 py-3 text-sm text-danger">{actionError}</div>}
      {error && <ErrorState title="Unable to load requests" message={error} onRetry={load} />}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card><p className="text-xs text-muted uppercase tracking-wider">Pending</p><p className="text-2xl font-bold text-ink mt-2">{pending.length}</p></Card>
        <Card><p className="text-xs text-muted uppercase tracking-wider">Cash pending handover</p><p className="text-2xl font-bold text-ink mt-2">{pending.filter((r) => r.method === "cash" && !r.cashReceived).length}</p></Card>
        <Card><p className="text-xs text-muted uppercase tracking-wider">Online pending confirmation</p><p className="text-2xl font-bold text-ink mt-2">{pending.filter((r) => r.method !== "cash").length}</p></Card>
      </div>

      <Card>
        {loading ? <LoadingState label="Loading requests..." /> : requests.length === 0 ? (
          <EmptyState title="No top-up requests" description="Customer top-up requests will appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted">
                  <th className="py-3 pr-4 font-semibold">Customer</th>
                  <th className="py-3 pr-4 font-semibold">Amount</th>
                  <th className="py-3 pr-4 font-semibold">Method</th>
                  <th className="py-3 pr-4 font-semibold">Reference</th>
                  <th className="py-3 pr-4 font-semibold">Cash received</th>
                  <th className="py-3 pr-4 font-semibold">Status</th>
                  <th className="py-3 pr-4 font-semibold">Requested</th>
                  <th className="py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => {
                  const busy = busyId === r.id;
                  return (
                    <tr key={r.id} className="border-b border-border/60 align-top">
                      <td className="py-3 pr-4">
                        <p className="font-medium text-ink">{r.customer?.name || "Customer"}</p>
                        <p className="text-xs text-muted">{r.customer?.khataNumber || "-"} · Bal {formatRs(r.customer?.balance || 0)}</p>
                        {r.note && <p className="text-xs text-muted mt-1">Note: {r.note}</p>}
                      </td>
                      <td className="py-3 pr-4 font-semibold text-ink">{formatRs(r.amountPKR)}</td>
                      <td className="py-3 pr-4 capitalize text-muted">{r.method}</td>
                      <td className="py-3 pr-4 text-muted break-all max-w-[180px]">{r.reference || "-"}</td>
                      <td className="py-3 pr-4">
                        {r.method === "cash" ? (
                          <StatusBadge status={r.cashReceived ? "completed" : "pending"} label={r.cashReceived ? "Received" : "Not received"} />
                        ) : <span className="text-xs text-muted">N/A</span>}
                      </td>
                      <td className="py-3 pr-4"><StatusBadge status={r.status} /></td>
                      <td className="py-3 pr-4 text-muted whitespace-nowrap">{fmt(r.createdAt)}</td>
                      <td className="py-3">
                        {r.status === "pending" ? (
                          <div className="flex flex-wrap gap-2">
                            {r.method === "cash" && !r.cashReceived && (
                              <Button size="sm" variant="outline" disabled={busy} onClick={() => markCash(r.id)}>Mark cash received</Button>
                            )}
                            <Button size="sm" disabled={busy || (r.method === "cash" && !r.cashReceived)} onClick={() => review(r.id, "approve")}>Approve</Button>
                            <Button size="sm" variant="ghost" disabled={busy} onClick={() => review(r.id, "reject")}>Reject</Button>
                          </div>
                        ) : <span className="text-xs text-muted">{r.reviewedAt ? `Reviewed ${fmt(r.reviewedAt)}` : "-"}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
