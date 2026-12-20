import { useEffect, useMemo, useState } from "react";
import { api, formatRs } from "../../lib/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import Card from "../../components/ui/Card.jsx";
import Button from "../../components/ui/Button.jsx";
import Input from "../../components/ui/Input.jsx";
import Modal from "../../components/ui/Modal.jsx";
import StatusBadge from "../../components/ui/StatusBadge.jsx";
import LoadingState from "../../components/ui/LoadingState.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import Receipt from "../../components/ui/Receipt.jsx";

function fmt_date(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" });
}

const status_filters = ["all", "pending", "preparing", "ready", "served", "completed", "cancelled"];

export default function AdminPOS() {
  const { refresh } = useAuth();
  const [menu, setMenu] = useState([]);
  const [cart, setCart] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [customer_id, setCustomerId] = useState("");
  const [order_type, setOrderType] = useState("dine-in");
  const [payment_method, setPaymentMethod] = useState("cash");
  const [discount_pkr, setDiscountPkr] = useState("0");
  const [tax_rate, setTaxRate] = useState("0");
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");
  const [field_errors, setFieldErrors] = useState({});
  const [receipt, setReceipt] = useState(null);
  const [order_filter, setOrderFilter] = useState("all");

  const load_orders = async () => {
    try {
      const res = await api("/orders");
      setOrders(res.orders || []);
    } catch {
      return;
    }
  };

  const load_all = async () => {
    setLoading(true);
    setError("");
    try {
      const [menu_res, orders_res, cust_res] = await Promise.all([
        api("/menu"),
        api("/orders"),
        api("/admin/customers?status=approved"),
      ]);
      setMenu((menu_res.items || []).filter((item) => item.available && item.dailyAvailable));
      setOrders(orders_res.orders || []);
      setCustomers(cust_res.customers || []);
    } catch (err) {
      setError(err.message || "Unable to load POS data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load_all();
    const timer = setInterval(load_orders, 5000);
    return () => clearInterval(timer);
  }, []);

  const add_to_cart = (item) => {
    setFieldErrors((prev) => ({ ...prev, cart: "", total: "" }));
    setCart((prev) => {
      const found = prev.find((entry) => entry.menuItemId === item.id);
      if (found) return prev.map((entry) => entry.menuItemId === item.id ? { ...entry, quantity: entry.quantity + 1 } : entry);
      return [...prev, { menuItemId: item.id, name: item.name, pricePKR: item.pricePKR, quantity: 1 }];
    });
  };

  const change_qty = (id, delta) => {
    setFieldErrors((prev) => ({ ...prev, cart: "", total: "" }));
    setCart((prev) => prev
      .map((entry) => entry.menuItemId === id ? { ...entry, quantity: entry.quantity + delta } : entry)
      .filter((entry) => entry.quantity > 0));
  };

  const subtotal = useMemo(() => cart.reduce((sum, entry) => sum + entry.pricePKR * entry.quantity, 0), [cart]);
  const computed_discount = Number(discount_pkr) || 0;
  const computed_tax_rate = Number(tax_rate) || 0;
  const taxable_amount = Math.max(0, subtotal - computed_discount);
  const computed_tax = Math.round(taxable_amount * computed_tax_rate) / 100;
  const grand_total = Math.round((taxable_amount + computed_tax) * 100) / 100;

  const place_order = async () => {
    const next_field_errors = {};
    if (cart.length === 0) next_field_errors.cart = "Add at least one item to the cart.";
    if (!Number.isFinite(computed_discount) || computed_discount < 0 || computed_discount > subtotal) {
      next_field_errors.discount = "Discount must be between 0 and the subtotal.";
    }
    if (!Number.isFinite(computed_tax_rate) || computed_tax_rate < 0 || computed_tax_rate > 100) {
      next_field_errors.tax = "Tax rate must be between 0 and 100.";
    }
    if (grand_total <= 0 && cart.length > 0) next_field_errors.total = "Order total must be greater than 0.";
    if (payment_method === "khata" && !customer_id) next_field_errors.customer = "Select a customer for khata payment.";
    setFieldErrors(next_field_errors);
    if (Object.keys(next_field_errors).length > 0) {
      setError("Fix the highlighted fields before placing the order.");
      return;
    }
    setPlacing(true);
    setError("");
    try {
      const payload = {
        customerId: payment_method === "khata" ? customer_id : null,
        orderType: order_type,
        paymentMethod: payment_method,
        items: cart.map((entry) => ({ menuItemId: entry.menuItemId, quantity: entry.quantity })),
        discountPKR: computed_discount,
        taxRate: computed_tax_rate,
      };
      const res = await api("/orders", { method: "POST", body: JSON.stringify(payload) });
      setCart([]);
      setDiscountPkr("0");
      setTaxRate("0");
      setReceipt(res.order);
      await load_orders();
      if (payment_method === "khata") await refresh();
    } catch (err) {
      setError(err.message || "Unable to place order.");
    } finally {
      setPlacing(false);
    }
  };

  const change_status = async (id, status) => {
    try {
      const target_order = orders.find((order) => order.id === id);
      const res = await api(`/orders/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
      setOrders((prev) => prev.map((order) => (order.id === id ? { ...order, ...res.order, customer: order.customer } : order)));
      if (status === "cancelled" && target_order?.paymentMethod === "khata") await refresh();
    } catch (err) {
      setError(err.message || "Unable to update order status.");
    }
  };

  const filtered_orders = order_filter === "all" ? orders : orders.filter((order) => order.status === order_filter);
  const selected_customer = customers.find((customer) => customer.id === customer_id);

  if (loading) return <LoadingState label="Loading POS..." />;
  if (error && menu.length === 0 && orders.length === 0 && customers.length === 0) {
    return <ErrorState title="Unable to load POS" message={error} onRetry={() => load_all()} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">Billing / POS</h1>
          <p className="text-sm text-muted mt-1">Build an order, apply discount and tax, and manage the live order queue.</p>
        </div>
        <button onClick={load_all} className="text-sm text-accent font-medium hover:text-accent-hover">Refresh</button>
      </div>

      {error && (
        <div className="rounded-xl border border-[#F0D2D6] bg-danger-soft px-4 py-3 text-sm text-danger flex items-center justify-between gap-3">
          <span>{error}</span>
          <button onClick={() => setError("")} className="text-xs font-semibold underline">Dismiss</button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        <div className="xl:col-span-3 space-y-6">
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-ink">Menu</h2>
                <p className="text-xs text-muted mt-1">Only items available today are shown.</p>
              </div>
            </div>
            {menu.length === 0 ? <EmptyState title="No items available today" /> : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {menu.map((item) => (
                  <button key={item.id} onClick={() => add_to_cart(item)}
                    className="text-left border border-border rounded-xl p-4 bg-white hover:border-accent hover:shadow-sm transition-all">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-ink">{item.name}</p>
                        <p className="text-xs text-muted mt-0.5">{item.category}</p>
                      </div>
                      <span className="text-accent font-bold text-sm shrink-0">{formatRs(item.pricePKR)}</span>
                    </div>
                    {item.isMessItem && <span className="inline-block mt-3 text-[10px] uppercase tracking-wider bg-gold-soft text-[#8A6820] px-2 py-0.5 rounded-full">Mess</span>}
                  </button>
                ))}
              </div>
            )}
          </Card>

          <Card padded={false}>
            <div className="px-6 py-4 border-b border-border">
              <h2 className="text-base font-semibold text-ink">Live orders</h2>
              <p className="text-xs text-muted mt-1">Pending → Preparing → Ready → Served / Paid.</p>
              <div className="flex flex-wrap gap-2 mt-3">
                {status_filters.map((status) => (
                  <button key={status} onClick={() => setOrderFilter(status)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize border ${order_filter === status ? "bg-charcoal text-white border-charcoal" : "bg-white text-muted border-border hover:text-ink"}`}>
                    {status}
                  </button>
                ))}
              </div>
            </div>
            {filtered_orders.length === 0 ? (
              <div className="p-6">
                {orders.length === 0
                  ? <EmptyState title="No orders yet" description="New orders will appear here." />
                  : <EmptyState title="No orders in this status" description="Choose another status filter." />}
              </div>
            ) : (
              <div className="divide-y divide-border">
                {filtered_orders.map((order) => (
                  <div key={order.id} className="px-6 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-ink">{order.orderNumber}</span>
                          <StatusBadge status={order.status} />
                          <span className="text-xs text-muted capitalize">{order.orderType} · {order.paymentMethod}</span>
                        </div>
                        <p className="text-xs text-muted mt-1">
                          {order.customer ? `${order.customer.name} · ` : ""}{fmt_date(order.createdAt)}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-ink">{formatRs(order.grandTotalPKR ?? order.subtotalPKR)}</span>
                        {(order.discountPKR > 0 || order.taxPKR > 0) && (
                          <p className="text-[11px] text-muted">Subtotal {formatRs(order.subtotalPKR)}</p>
                        )}
                      </div>
                    </div>
                    <div className="mt-2 text-xs text-muted">
                      {order.items.map((item) => `${item.name} x${item.quantity}`).join(", ")}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => setReceipt(order)}>Receipt</Button>
                      {order.status === "pending" && <Button size="sm" variant="secondary" onClick={() => change_status(order.id, "preparing")}>Start preparing</Button>}
                      {order.status === "preparing" && <Button size="sm" variant="secondary" onClick={() => change_status(order.id, "ready")}>Mark ready</Button>}
                      {order.status === "ready" && <Button size="sm" onClick={() => change_status(order.id, "served")}>Served / Paid</Button>}
                      {order.status === "served" && <Button size="sm" variant="outline" onClick={() => change_status(order.id, "completed")}>Complete</Button>}
                      {!["served", "completed", "cancelled"].includes(order.status) && (
                        <Button size="sm" variant="ghost" onClick={() => {
                          if (window.confirm(`Cancel ${order.orderNumber}?`)) change_status(order.id, "cancelled");
                        }}>Cancel</Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="xl:col-span-2">
          <Card className="sticky top-24">
            <h2 className="text-base font-semibold text-ink">Current bill</h2>
            <p className="text-xs text-muted mt-1">Prices are recalculated by the server when you place the order.</p>

            <div className="mt-5 space-y-3">
              <label className="block">
                <span className="block text-sm font-medium text-ink mb-1.5">Order type</span>
                <select value={order_type} onChange={(event) => setOrderType(event.target.value)} className="w-full rounded-xl border border-border px-4 py-3 text-sm bg-white outline-none focus:border-accent">
                  <option value="dine-in">Dine-in</option>
                  <option value="takeaway">Takeaway</option>
                  <option value="mess">Mess</option>
                </select>
              </label>

              <label className="block">
                <span className="block text-sm font-medium text-ink mb-1.5">Payment method</span>
                <select value={payment_method} onChange={(event) => setPaymentMethod(event.target.value)} className="w-full rounded-xl border border-border px-4 py-3 text-sm bg-white outline-none focus:border-accent">
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="khata">Khata</option>
                </select>
              </label>

              {payment_method === "khata" && (
                <label className="block">
                  <span className="block text-sm font-medium text-ink mb-1.5">Customer</span>
                  <select value={customer_id} onChange={(event) => { setCustomerId(event.target.value); setFieldErrors((prev) => ({ ...prev, customer: "" })); }}
                    className={`w-full rounded-xl border px-4 py-3 text-sm bg-white outline-none focus:border-accent ${field_errors.customer ? "border-danger" : "border-border"}`}>
                    <option value="">Select customer</option>
                    {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name} · {formatRs(customer.balance ?? 0)}</option>)}
                  </select>
                  {field_errors.customer && <span className="mt-1.5 block text-xs text-danger">{field_errors.customer}</span>}
                  {selected_customer && (
                    <span className="block mt-2 text-xs text-muted">Khata: {selected_customer.khataNumber || "—"} · Balance: {formatRs(selected_customer.balance ?? 0)}</span>
                  )}
                </label>
              )}

              <div className="grid grid-cols-2 gap-3">
                <Input label="Discount (Rs.)" type="number" min="0" max={subtotal} value={discount_pkr} error={field_errors.discount}
                  onChange={(event) => { setDiscountPkr(event.target.value); setFieldErrors((prev) => ({ ...prev, discount: "" })); }} />
                <Input label="Tax (%)" type="number" min="0" max="100" step="0.5" value={tax_rate} error={field_errors.tax}
                  onChange={(event) => { setTaxRate(event.target.value); setFieldErrors((prev) => ({ ...prev, tax: "" })); }} />
              </div>
            </div>

            <div className="mt-6 border-t border-border pt-4">
              {cart.length === 0 ? (
                <div className="text-center py-4">
                  <p className="text-sm text-muted">Cart is empty.</p>
                  {field_errors.cart && <p className="text-xs text-danger mt-1">{field_errors.cart}</p>}
                </div>
              ) : (
                <div className="space-y-3">
                  {cart.map((entry) => (
                    <div key={entry.menuItemId} className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink truncate">{entry.name}</p>
                        <p className="text-xs text-muted">{formatRs(entry.pricePKR)} each</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button onClick={() => change_qty(entry.menuItemId, -1)} className="w-7 h-7 rounded-lg border border-border text-muted hover:text-ink">-</button>
                        <span className="text-sm font-semibold w-4 text-center">{entry.quantity}</span>
                        <button onClick={() => change_qty(entry.menuItemId, 1)} className="w-7 h-7 rounded-lg border border-border text-muted hover:text-ink">+</button>
                        <span className="text-sm font-semibold w-20 text-right">{formatRs(entry.pricePKR * entry.quantity)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6 border-t border-border pt-4 space-y-1.5 text-sm">
              <div className="flex justify-between"><span className="text-muted">Subtotal</span><span className="text-ink">{formatRs(subtotal)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Discount</span><span className="text-success">-{formatRs(computed_discount)}</span></div>
              <div className="flex justify-between"><span className="text-muted">Tax ({computed_tax_rate}%)</span><span className="text-ink">{formatRs(computed_tax)}</span></div>
              <div className="flex justify-between border-t border-border pt-2 text-lg font-bold text-ink">
                <span>Grand total</span><span className="text-accent">{formatRs(grand_total)}</span>
              </div>
              {field_errors.total && <p className="text-xs text-danger">{field_errors.total}</p>}
            </div>

            <Button className="w-full mt-5" size="lg" onClick={place_order} disabled={placing || cart.length === 0}>
              {placing ? "Placing order..." : "Place order"}
            </Button>
          </Card>
        </div>
      </div>

      {receipt && (
        <Modal open title={`Receipt · ${receipt.orderNumber}`} onClose={() => setReceipt(null)} width="max-w-xl">
          <Receipt order={receipt} />
        </Modal>
      )}
    </div>
  );
}
