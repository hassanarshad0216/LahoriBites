import { useEffect, useState } from "react";
import { api, formatRs } from "../../lib/api.js";
import Card from "../../components/ui/Card.jsx";
import StatusBadge from "../../components/ui/StatusBadge.jsx";
import LoadingState from "../../components/ui/LoadingState.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import Modal from "../../components/ui/Modal.jsx";
import Button from "../../components/ui/Button.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import Receipt from "../../components/ui/Receipt.jsx";

function fmtDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" });
}

export default function CustomerOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState(null);

  const load = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const res = await api("/orders/my");
      setOrders(res.orders || []);
    } catch (e) {
      setError(e.message || "Unable to load your orders.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(() => load({ silent: true }), 8000);
    return () => clearInterval(timer);
  }, []);

  const khataOrders = orders.filter((o) => o.paymentMethod === "khata");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-accent text-xs font-semibold tracking-[0.2em] uppercase">My Account</p>
          <h1 className="text-2xl font-bold text-ink mt-1">My Orders</h1>
          <p className="text-sm text-muted mt-1">Track order status and view receipts.</p>
        </div>
        <button onClick={load} className="text-sm text-accent font-medium hover:text-accent-hover">Refresh</button>
      </div>

      {error && !loading && orders.length === 0 ? (
        <Card><ErrorState title="Unable to load orders" message={error} onRetry={() => load()} /></Card>
      ) : error && (
        <div className="rounded-xl border border-[#F0D2D6] bg-danger-soft px-4 py-3 text-sm text-danger flex justify-between gap-3">
          <span>{error}</span><button onClick={load} className="underline font-semibold">Retry</button>
        </div>
      )}

      {loading ? <LoadingState label="Loading orders..." /> : orders.length === 0 ? (
        <Card><EmptyState title="No orders yet" description="Place an order from the menu to see it here." /></Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2" padded={false}>
            <div className="px-6 py-4 border-b border-border">
              <h2 className="text-base font-semibold text-ink">Order history</h2>
              <p className="text-xs text-muted mt-1">{orders.length} order{orders.length === 1 ? "" : "s"}</p>
            </div>
            <div className="divide-y divide-border">
              {orders.map((o) => (
                <div key={o.id} className="px-6 py-4 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-ink">{o.orderNumber}</span>
                      <StatusBadge status={o.status} />
                      {o.paymentMethod === "khata" && <StatusBadge status="approved" label="Khata" />}
                    </div>
                    <p className="text-xs text-muted mt-1">{fmtDate(o.createdAt)} · {o.orderType} · {o.paymentMethod}</p>
                    <p className="text-xs text-muted mt-1">{o.items.map((i) => `${i.name} x${i.quantity}`).join(", ")}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-ink">{formatRs(o.grandTotalPKR ?? o.subtotalPKR)}</p>
                    <button onClick={() => setReceipt(o)} className="mt-2 text-xs text-accent font-medium hover:text-accent-hover">Receipt</button>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="bg-gradient-to-br from-white to-cream h-fit">
            <h2 className="text-base font-semibold text-ink">Khata-billed orders</h2>
            <p className="text-xs text-muted mt-1">Orders charged to your khata ledger.</p>
            <p className="mt-4 text-2xl font-bold text-ink">{khataOrders.length}</p>
            <div className="mt-4 space-y-2">
              {khataOrders.slice(0, 5).map((o) => (
                <button key={o.id} onClick={() => setReceipt(o)} className="w-full text-left border border-border rounded-lg p-3 bg-white hover:border-accent">
                  <div className="flex justify-between text-sm"><span className="font-medium text-ink">{o.orderNumber}</span><span className="font-semibold text-danger">{formatRs(o.grandTotalPKR ?? o.subtotalPKR)}</span></div>
                  <p className="text-xs text-muted mt-1">{fmtDate(o.createdAt)}</p>
                  {o.khataTransactionId?.balanceAfter !== undefined && (
                    <p className="text-xs text-muted mt-1">Balance after: {formatRs(o.khataTransactionId.balanceAfter)}</p>
                  )}
                </button>
              ))}
              {khataOrders.length === 0 && <p className="text-sm text-muted">No khata orders yet.</p>}
            </div>
          </Card>
        </div>
      )}

      {receipt && (
        <Modal open title={`Receipt · ${receipt.orderNumber}`} onClose={() => setReceipt(null)} width="max-w-xl">
          <Receipt order={receipt} />
          <div className="mt-4 flex justify-end no-print"><Button onClick={() => setReceipt(null)}>Close</Button></div>
        </Modal>
      )}
    </div>
  );
}
