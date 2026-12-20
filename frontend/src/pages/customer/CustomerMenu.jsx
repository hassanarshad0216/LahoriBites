import { useEffect, useMemo, useState } from "react";
import { api, formatRs } from "../../lib/api.js";
import Card from "../../components/ui/Card.jsx";
import Button from "../../components/ui/Button.jsx";
import Modal from "../../components/ui/Modal.jsx";
import StatusBadge from "../../components/ui/StatusBadge.jsx";
import LoadingState from "../../components/ui/LoadingState.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import Receipt from "../../components/ui/Receipt.jsx";

function fmtDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" });
}

export default function CustomerMenu() {
  const [items, setItems] = useState([]);
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [orderType, setOrderType] = useState("dine-in");
  const [placing, setPlacing] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");

  const load = async () => {
    setLoading(true);
    try {
      const res = await api("/menu?available=true");
      setItems(res.items || []);
    } catch (e) {
      setError(e.message || "Unable to load menu.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const categories = useMemo(() => ["all", ...Array.from(new Set(items.map((i) => i.category)))], [items]);
  const filtered = category === "all" ? items.filter((i) => i.dailyAvailable || i.isMessItem) : items.filter((i) => i.category === category);
  const searched = search.trim() ? filtered.filter((i) => (i.name + " " + i.description).toLowerCase().includes(search.toLowerCase())) : filtered;

  const add = (item) => setCart((prev) => {
    const f = prev.find((c) => c.menuItemId === item.id);
    if (f) return prev.map((c) => c.menuItemId === item.id ? { ...c, quantity: c.quantity + 1 } : c);
    return [...prev, { menuItemId: item.id, name: item.name, pricePKR: item.pricePKR, quantity: 1 }];
  });
  const qty = (id, d) => setCart((prev) => prev.map((c) => c.menuItemId === id ? { ...c, quantity: c.quantity + d } : c).filter((c) => c.quantity > 0));
  const total = cart.reduce((s, c) => s + c.pricePKR * c.quantity, 0);

  const place = async () => {
    if (cart.length === 0) return;
    setPlacing(true);
    setError("");
    try {
      const res = await api("/orders", {
        method: "POST",
        body: JSON.stringify({
          orderType,
          paymentMethod: "cash",
          items: cart.map((c) => ({ menuItemId: c.menuItemId, quantity: c.quantity })),
        }),
      });
      setCart([]);
      setReceipt(res.order);
    } catch (e) {
      setError(e.message || "Unable to place order.");
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-accent text-xs font-semibold tracking-[0.2em] uppercase">Lahori Bites</p>
        <h1 className="text-2xl font-bold text-ink mt-1">Today's Menu</h1>
        <p className="text-sm text-muted mt-1">Fresh from our kitchen. Add items to your cart.</p>
      </div>

      {error && (
        <div className="rounded-xl border border-[#F0D2D6] bg-danger-soft px-4 py-3 text-sm text-danger flex justify-between gap-3">
          <span>{error}</span><button onClick={load} className="underline font-semibold">Retry</button>
        </div>
      )}
      {error && !loading && items.length === 0 && <ErrorState title="Unable to load menu" message={error} onRetry={load} />}

      <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <button key={c} onClick={() => setCategory(c)} className={`px-3 py-2 rounded-lg text-xs font-medium border ${category === c ? "bg-charcoal text-white border-charcoal" : "bg-white text-muted border-border hover:text-ink"}`}>
              {c === "all" ? "All" : c}
            </button>
          ))}
        </div>
        <div className="w-full lg:w-72">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search dishes" className="w-full rounded-xl border border-border px-4 py-3 text-sm bg-white outline-none focus:border-accent" />
        </div>
      </div>

      {loading ? <LoadingState label="Loading menu..." /> : searched.length === 0 ? <EmptyState title="No dishes found" /> : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {searched.map((item) => (
            <Card key={item.id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-sm font-semibold text-ink">{item.name}</h2>
                  <span className="text-accent font-bold shrink-0">{formatRs(item.pricePKR)}</span>
                </div>
                <p className="text-xs text-muted mt-1 min-h-[40px]">{item.description || "Delicious Lahori favourite."}</p>
                <div className="mt-3 flex gap-2">
                  <StatusBadge status={item.dailyAvailable ? "active" : "inactive"} label={item.dailyAvailable ? "Available today" : "Not today"} />
                  {item.isMessItem && <StatusBadge status="approved" label="Mess" />}
                </div>
              </div>
              <Button className="w-full mt-4" size="sm" onClick={() => add(item)}>Add to cart</Button>
            </Card>
          ))}
        </div>
      )}

      {cart.length > 0 && (
        <Card className="sticky bottom-20 z-20 border-accent/30 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-ink">Your cart · {cart.reduce((s, c) => s + c.quantity, 0)} items</p>
              <div className="mt-1 flex flex-wrap gap-2">
                {cart.map((c) => (
                  <span key={c.menuItemId} className="inline-flex items-center gap-2 bg-cream border border-border rounded-lg px-2 py-1 text-xs text-muted">
                    {c.name} x{c.quantity}
                    <button onClick={() => qty(c.menuItemId, -1)} className="text-danger font-bold">×</button>
                  </span>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <select value={orderType} onChange={(e) => setOrderType(e.target.value)} className="rounded-xl border border-border px-3 py-2 text-sm bg-white">
                <option value="dine-in">Dine-in</option>
                <option value="takeaway">Takeaway</option>
                <option value="mess">Mess</option>
              </select>
              <span className="text-lg font-bold text-ink">{formatRs(total)}</span>
              <Button onClick={place} disabled={placing}>{placing ? "Placing..." : "Place order"}</Button>
            </div>
          </div>
        </Card>
      )}

      {receipt && (
        <Modal open title={`Order ${receipt.orderNumber}`} onClose={() => setReceipt(null)} width="max-w-xl">
          <Receipt order={receipt} />
          <div className="mt-4 flex justify-end no-print"><Button onClick={() => setReceipt(null)}>Done</Button></div>
        </Modal>
      )}
    </div>
  );
}
