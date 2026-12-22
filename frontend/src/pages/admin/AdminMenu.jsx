import { useEffect, useMemo, useState } from "react";
import { api, formatRs } from "../../lib/api.js";
import Card from "../../components/ui/Card.jsx";
import Button from "../../components/ui/Button.jsx";
import Input from "../../components/ui/Input.jsx";
import Modal from "../../components/ui/Modal.jsx";
import StatusBadge from "../../components/ui/StatusBadge.jsx";
import LoadingState from "../../components/ui/LoadingState.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";

const blank = { name: "", category: "Main Course", pricePKR: "", costPricePKR: "", description: "", available: true, dailyAvailable: true, isMessItem: false };

export default function AdminMenu({ mode = "menu" }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("search", query.trim());
      if (category !== "all") params.set("category", category);
      const data = await api(`/menu?${params.toString()}`);
      setItems(data.items || []);
    } catch (e) {
      setError(e.message || "Unable to load menu.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [query, category]);

  const categories = useMemo(() => ["all", ...Array.from(new Set(items.map((i) => i.category)))], [items]);
  const shown = useMemo(() => {
    if (mode === "availability") return items.filter((i) => i.available);
    return items;
  }, [items, mode]);

  const openEdit = (item) => {
    setEditing(item);
    setForm(item ? {
      name: item.name, category: item.category, pricePKR: String(item.pricePKR ?? ""), costPricePKR: String(item.costPricePKR ?? 0),
      description: item.description || "", available: item.available, dailyAvailable: item.dailyAvailable, isMessItem: item.isMessItem,
    } : { ...blank });
    setFormError("");
  };

  const toggle = async (item, field) => {
    try {
      const res = await api(`/menu/${item.id}`, { method: "PATCH", body: JSON.stringify({ [field]: !item[field] }) });
      setItems((prev) => prev.map((i) => (i.id === item.id ? res.item : i)));
    } catch (e) {
      alert(e.message || "Unable to update item.");
    }
  };

  const remove = async (item) => {
    if (!window.confirm(`Delete "${item.name}"?`)) return;
    try {
      await api(`/menu/${item.id}`, { method: "DELETE" });
      setItems((prev) => prev.filter((i) => i.id !== item.id));
    } catch (e) {
      alert(e.message || "Unable to delete item.");
    }
  };

  const save = async (e) => {
    e.preventDefault();
    setFormError("");
    const price = Number(form.pricePKR);
    const cost = Number(form.costPricePKR === "" ? 0 : form.costPricePKR);
    if (!form.name.trim()) { setFormError("Name is required."); return; }
    if (!Number.isFinite(price) || price < 0) { setFormError("Price must be 0 or greater."); return; }
    if (!Number.isFinite(cost) || cost < 0) { setFormError("Cost price must be 0 or greater."); return; }
    setSaving(true);
    try {
      const payload = { ...form, pricePKR: price, costPricePKR: cost };
      if (editing) {
        const res = await api(`/menu/${editing.id}`, { method: "PATCH", body: JSON.stringify(payload) });
        setItems((prev) => prev.map((i) => (i.id === editing.id ? res.item : i)));
      } else {
        const res = await api(`/menu`, { method: "POST", body: JSON.stringify(payload) });
        setItems((prev) => [res.item, ...prev]);
      }
      setEditing(null);
    } catch (e) {
      setFormError(e.message || "Unable to save item.");
    } finally {
      setSaving(false);
    }
  };

  const previewPrice = Number(form.pricePKR || 0);
  const previewCost = Number(form.costPricePKR || 0);
  const previewProfit = Math.round((previewPrice - previewCost) * 100) / 100;
  const previewMargin = previewPrice > 0 ? Math.round(((previewPrice - previewCost) / previewPrice) * 10000) / 100 : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">{mode === "availability" ? "Daily Availability" : "Menu Management"}</h1>
          <p className="text-sm text-muted mt-1">
            {mode === "availability" ? "Control which items are available today." : "Create and manage Lahori Bites menu items, prices, cost and profit margin."}
          </p>
        </div>
        {mode === "menu" && <Button onClick={() => openEdit(null)}>+ Add item</Button>}
      </div>

      <Card>
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between mb-5">
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <button key={c} onClick={() => setCategory(c)}
                className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${category === c ? "bg-charcoal text-white border-charcoal" : "bg-white text-muted border-border hover:text-ink"}`}>
                {c === "all" ? "All categories" : c}
              </button>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); setQuery(search); }} className="flex gap-2 w-full lg:w-auto">
            <div className="flex-1 lg:w-72">
              <Input placeholder="Search name or description" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Button type="submit" variant="secondary">Search</Button>
          </form>
        </div>

        {error && <div className="mb-4 rounded-xl border border-[#F0D2D6] bg-danger-soft px-4 py-3 text-sm text-danger">{error}</div>}

        {loading ? <LoadingState label="Loading menu..." /> : shown.length === 0 ? (
          <EmptyState title="No menu items" description="Add a menu item or change your filters." actionLabel={mode === "menu" ? "Add item" : undefined} onAction={mode === "menu" ? () => openEdit(null) : undefined} />
        ) : (
          <div className="overflow-x-auto border border-border rounded-xl">
            <table className="w-full text-sm min-w-[980px]">
              <thead className="bg-cream">
                <tr className="text-left text-xs text-muted uppercase tracking-wider">
                  <th className="px-4 py-3 font-semibold">Item</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Sale Price</th>
                  <th className="px-4 py-3 font-semibold">Cost</th>
                  <th className="px-4 py-3 font-semibold">Profit</th>
                  <th className="px-4 py-3 font-semibold">Margin</th>
                  <th className="px-4 py-3 font-semibold">Available</th>
                  <th className="px-4 py-3 font-semibold">Today</th>
                  <th className="px-4 py-3 font-semibold">Mess</th>
                  {mode === "menu" && <th className="px-4 py-3 font-semibold text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-white">
                {shown.map((i) => {
                  const profit = i.profitPKR ?? (Number(i.pricePKR || 0) - Number(i.costPricePKR || 0));
                  const margin = i.marginPercent ?? (Number(i.pricePKR) > 0 ? ((Number(i.pricePKR) - Number(i.costPricePKR || 0)) / Number(i.pricePKR)) * 100 : 0);
                  return (
                  <tr key={i.id} className="hover:bg-cream/40">
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">{i.name}</div>
                      {i.description && <div className="text-xs text-muted mt-0.5 max-w-xs truncate">{i.description}</div>}
                    </td>
                    <td className="px-4 py-3 text-muted">{i.category}</td>
                    <td className="px-4 py-3 font-semibold text-ink">{formatRs(i.pricePKR)}</td>
                    <td className="px-4 py-3 text-muted">{formatRs(i.costPricePKR || 0)}</td>
                    <td className={`px-4 py-3 font-semibold ${profit >= 0 ? "text-success" : "text-danger"}`}>{formatRs(profit)}</td>
                    <td className={`px-4 py-3 font-semibold ${margin >= 0 ? "text-success" : "text-danger"}`}>{Number(margin).toFixed(1)}%</td>
                    <td className="px-4 py-3"><StatusBadge status={i.available ? "active" : "inactive"} label={i.available ? "Yes" : "No"} /></td>
                    <td className="px-4 py-3">
                      <button onClick={() => toggle(i, "dailyAvailable")} className="shrink-0">
                        <StatusBadge status={i.dailyAvailable ? "approved" : "inactive"} label={i.dailyAvailable ? "Today" : "Off"} />
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <button onClick={() => toggle(i, "isMessItem")} className="shrink-0">
                        <StatusBadge status={i.isMessItem ? "approved" : "inactive"} label={i.isMessItem ? "Mess" : "No"} />
                      </button>
                    </td>
                    {mode === "menu" && (
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <button onClick={() => toggle(i, "available")} className="text-xs text-accent font-medium hover:text-accent-hover">Toggle</button>
                          <button onClick={() => openEdit(i)} className="text-xs text-ink font-medium hover:text-accent">Edit</button>
                          <button onClick={() => remove(i)} className="text-xs text-danger font-medium hover:opacity-70">Delete</button>
                        </div>
                      </td>
                    )}
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {editing !== null && (
        <Modal open title={editing ? "Edit menu item" : "Add menu item"} onClose={() => setEditing(null)}>
          <form onSubmit={save} className="space-y-4">
            {formError && <div className="rounded-lg border border-[#F0D2D6] bg-danger-soft px-3 py-2 text-sm text-danger">{formError}</div>}
            <Input label="Item name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Chicken Karahi" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Category" value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} placeholder="Main Course" />
              <Input label="Sale Price (Rs.)" type="number" min="0" value={form.pricePKR} onChange={(e) => setForm((f) => ({ ...f, pricePKR: e.target.value }))} placeholder="0" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Cost Price (Rs.)" type="number" min="0" value={form.costPricePKR} onChange={(e) => setForm((f) => ({ ...f, costPricePKR: e.target.value }))} placeholder="0" />
              <div className="rounded-xl border border-border bg-cream/50 px-4 py-3">
                <p className="text-xs text-muted">Profit / Margin (auto)</p>
                <p className={`text-sm font-semibold mt-1 ${previewProfit >= 0 ? "text-success" : "text-danger"}`}>{formatRs(previewProfit)} ({previewMargin.toFixed(1)}%)</p>
                <p className="text-[11px] text-muted mt-1">Admin-only. Customers never see cost/margin.</p>
              </div>
            </div>
            <label className="block">
              <span className="block text-sm font-medium text-ink mb-1.5">Description</span>
              <textarea rows="3" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                className="w-full rounded-xl border border-border px-4 py-3 text-sm text-ink bg-white outline-none focus:border-accent focus:ring-2 focus:ring-accent/10 resize-none" />
            </label>
            <div className="flex flex-wrap gap-5">
              {[["available", "Available"], ["dailyAvailable", "Available today"], ["isMessItem", "Mess item"]].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-sm text-muted cursor-pointer">
                  <input type="checkbox" checked={!!form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.checked }))} className="w-4 h-4 accent-[#E8640C]" />
                  {label}
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save item"}</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
