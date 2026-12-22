import { useEffect, useState } from "react";
import { api, formatRs } from "../../lib/api.js";
import Card from "../../components/ui/Card.jsx";
import Button from "../../components/ui/Button.jsx";
import StatusBadge from "../../components/ui/StatusBadge.jsx";
import LoadingState from "../../components/ui/LoadingState.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";

const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const DAY_LABELS = { monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday", thursday: "Thursday", friday: "Friday", saturday: "Saturday", sunday: "Sunday" };

function MenuEditor() {
  const [days, setDays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedDay, setSelectedDay] = useState("monday");
  const [itemsText, setItemsText] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api("/admin/mess/menu");
      const list = res.days || [];
      setDays(list);
      const current = list.find((d) => d.day === selectedDay) || list[0];
      if (current) {
        setSelectedDay(current.day);
        setItemsText((current.items || []).map((i) => i.note ? `${i.name} (${i.note})` : i.name).join("\n"));
      }
    } catch (err) {
      setError(err.message || "Unable to load mess menu.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const selectDay = (day) => {
    setSelectedDay(day);
    const found = days.find((d) => d.day === day);
    setItemsText(((found?.items) || []).map((i) => i.note ? `${i.name} (${i.note})` : i.name).join("\n"));
    setNotice("");
    setError("");
  };

  const parseItems = (text) => {
    return text.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
      const m = line.match(/^(.+?)\s*\((.+)\)\s*$/);
      if (m) return { name: m[1].trim(), note: m[2].trim() };
      return { name: line, note: "" };
    });
  };

  const save = async () => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const items = parseItems(itemsText);
      const res = await api(`/admin/mess/menu/${selectedDay}`, {
        method: "PUT",
        body: JSON.stringify({ items }),
      });
      setDays((prev) => {
        const next = prev.filter((d) => d.day !== selectedDay);
        return [...next, res.day].sort((a, b) => WEEKDAYS.indexOf(a.day) - WEEKDAYS.indexOf(b.day));
      });
      setNotice(`${DAY_LABELS[selectedDay]} menu saved.`);
    } catch (err) {
      setError(err.message || "Unable to save mess menu.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading mess menu..." />;

  return (
    <div className="space-y-4">
      {error && <div className="rounded-xl border border-[#F0D2D6] bg-danger-soft px-4 py-3 text-sm text-danger">{error}</div>}
      {notice && <div className="rounded-xl border border-[#CBE6D9] bg-success-soft px-4 py-3 text-sm text-success">{notice}</div>}
      <div className="flex flex-wrap gap-2">
        {WEEKDAYS.map((day) => (
          <button key={day} onClick={() => selectDay(day)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border capitalize ${selectedDay === day ? "bg-charcoal text-white border-charcoal" : "bg-white text-muted border-border hover:text-ink"}`}>
            {DAY_LABELS[day].slice(0, 3)}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <label className="block">
            <span className="block text-sm font-medium text-ink mb-1.5">{DAY_LABELS[selectedDay]} items (one per line)</span>
            <textarea rows={10} value={itemsText} onChange={(e) => setItemsText(e.target.value)}
              placeholder={"e.g.\nDaal Chawal\nChicken Curry (boneless)\nSalad\nRaita"}
              className="w-full rounded-xl border border-border px-4 py-3 text-sm text-ink bg-white placeholder:text-[#A8A29A] outline-none focus:border-accent focus:ring-2 focus:ring-accent/10 resize-none" />
            <span className="mt-1 block text-[11px] text-muted">Format: Item name (optional note). Leave empty and save to clear the day.</span>
          </label>
          <div className="mt-3 flex gap-2">
            <Button onClick={save} disabled={saving}>{saving ? "Saving..." : `Save ${DAY_LABELS[selectedDay]}`}</Button>
            <Button variant="outline" onClick={() => setItemsText("")} disabled={saving}>Clear</Button>
          </div>
        </div>
        <div className="border border-border rounded-xl bg-cream/50 p-4">
          <p className="text-sm font-semibold text-ink mb-3">Weekly overview</p>
          <div className="space-y-3">
            {WEEKDAYS.map((day) => {
              const d = days.find((x) => x.day === day);
              const items = d?.items || [];
              return (
                <div key={day} className={`rounded-lg border px-3 py-2 ${day === selectedDay ? "border-accent bg-white" : "border-border bg-white/60"}`}>
                  <div className="flex items-center justify-between gap-2">
                    <button onClick={() => selectDay(day)} className="text-xs font-semibold text-ink hover:text-accent text-left">{DAY_LABELS[day]}</button>
                    <span className="text-[10px] text-muted">{items.length} item{items.length === 1 ? "" : "s"}</span>
                  </div>
                  <p className="text-[11px] text-muted mt-1">{items.length ? items.map((i) => i.name).join(", ") : "No items set"}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminMess() {
  const [tab, setTab] = useState("requests");
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status_filter, setStatusFilter] = useState("all");
  const [action_id, setActionId] = useState(null);
  const [headcount, setHeadcount] = useState(null);
  const [mealRate, setMealRate] = useState(0);

  const load = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const [res, summary] = await Promise.all([
        api("/admin/mess"),
        api("/admin/mess/headcount"),
      ]);
      setSchedules(res.schedules || []);
      setMealRate(res.mealRatePKR || summary.mealRatePKR || 0);
      setHeadcount(summary);
    } catch (err) {
      setError(err.message || "Unable to load mess requests.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const review = async (customer_id, status) => {
    setActionId(customer_id);
    setError("");
    try {
      const res = await api(`/admin/mess/${customer_id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setSchedules((prev) => prev.map((s) => (s.customerId === customer_id ? res.schedule : s)));
      await load({ silent: true });
    } catch (err) {
      setError(err.message || "Unable to review request.");
    } finally {
      setActionId(null);
    }
  };

  const counts = {
    pending: schedules.filter((s) => s.status === "pending").length,
    approved: schedules.filter((s) => s.status === "approved").length,
    rejected: schedules.filter((s) => s.status === "rejected").length,
    cancelled: schedules.filter((s) => s.status === "cancelled").length,
  };
  const shown = status_filter === "all" ? schedules : schedules.filter((s) => s.status === status_filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">Mess Management</h1>
          <p className="text-sm text-muted mt-1">Manage day-wise mess menu and review monthly subscription requests.</p>
        </div>
        <button onClick={() => load()} className="text-sm text-accent font-medium hover:text-accent-hover">Refresh</button>
      </div>

      <div className="flex flex-wrap gap-2">
        {[["requests", "Subscription Requests"], ["menu", "Day-wise Mess Menu"]].map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)}
            className={`px-4 py-2 rounded-xl text-sm font-medium border ${tab === key ? "bg-charcoal text-white border-charcoal" : "bg-white text-muted border-border hover:text-ink"}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === "menu" ? (
        <Card>
          <h2 className="text-base font-semibold text-ink mb-1">Day-wise Mess Menu</h2>
          <p className="text-xs text-muted mb-5">Set items for each day (Monday–Sunday). Customers will see this menu.</p>
          <MenuEditor />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[
              ["Pending", counts.pending, "pending"],
              ["Approved", counts.approved, "active"],
              ["Rejected", counts.rejected, "rejected"],
              ["Active today", headcount?.counts?.active ?? 0, "active"],
            ].map(([label, value, tone]) => (
              <Card key={label} className="flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted font-semibold">{label}</p>
                  <p className="text-2xl font-bold text-ink mt-1">{value}</p>
                </div>
                <StatusBadge status={tone} label={String(label)} />
              </Card>
            ))}
          </div>

          <Card padded={false}>
            <div className="px-6 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-ink">Subscription requests</h2>
                <p className="text-xs text-muted mt-1">30-day plan · Daily rate {formatRs(mealRate)} · Total {formatRs(Math.round(mealRate * 30 * 100) / 100)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {["all", "pending", "approved", "rejected", "cancelled"].map((status) => (
                  <button key={status} onClick={() => setStatusFilter(status)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border capitalize ${status_filter === status ? "bg-charcoal text-white border-charcoal" : "bg-white text-muted border-border hover:text-ink"}`}>
                    {status}
                  </button>
                ))}
              </div>
            </div>

            {error && <div className="m-6 rounded-xl border border-[#F0D2D6] bg-danger-soft px-4 py-3 text-sm text-danger flex justify-between gap-3"><span>{error}</span><button onClick={() => load()} className="underline font-semibold">Retry</button></div>}
            {error && !loading && schedules.length === 0 && <div className="p-6"><ErrorState title="Unable to load mess requests" message={error} onRetry={() => load()} /></div>}
            {loading ? <LoadingState label="Loading mess requests..." /> : shown.length === 0 ? (
              <div className="p-6"><EmptyState title="No mess requests" description="Customer monthly mess subscription requests will appear here." /></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[1100px]">
                  <thead className="bg-cream">
                    <tr className="text-left text-xs text-muted uppercase tracking-wider">
                      <th className="px-4 py-3 font-semibold">Customer</th>
                      <th className="px-4 py-3 font-semibold">Month / Period</th>
                      <th className="px-4 py-3 font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">Payment</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-white">
                    {shown.map((s) => (
                      <tr key={s.customerId || s.id} className="hover:bg-cream/40 align-top">
                        <td className="px-4 py-3">
                          <div className="font-medium text-ink">{s.customer?.name || "-"}</div>
                          <div className="text-xs text-muted mt-0.5">{s.customer?.email}</div>
                          <div className="text-xs text-muted">{s.customer?.phone || ""}</div>
                        </td>
                        <td className="px-4 py-3 text-muted">
                          <div className="text-ink font-medium">{s.month || "-"}</div>
                          <div className="text-xs mt-0.5">{s.startDate || "-"} → {s.endDate || "-"}</div>
                          <div className="text-[11px] mt-0.5">{s.totalDays || 30} days</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-ink">{formatRs(s.amountPKR || 0)}</div>
                          <div className="text-[11px] text-muted mt-0.5">{formatRs(s.dailyRatePKR || 0)}/day</div>
                        </td>
                        <td className="px-4 py-3 text-muted">
                          <div className="capitalize text-ink">{s.paymentMethod || "-"}</div>
                          <div className="text-[11px] mt-0.5 break-all">{s.paymentReference || "No reference"}</div>
                          <div className="mt-1"><StatusBadge status={s.paymentStatus === "paid" ? "completed" : s.paymentStatus === "pending_verification" ? "pending" : "cancelled"} label={s.paymentStatus || "unpaid"} /></div>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={s.status} />
                          {s.note && <div className="text-[11px] text-muted mt-1 max-w-[180px]">{s.note}</div>}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end flex-wrap gap-2">
                            {s.status === "pending" ? (
                              <>
                                <Button size="sm" onClick={() => review(s.customerId, "approved")} disabled={action_id === s.customerId}>Approve</Button>
                                <Button size="sm" variant="outline" onClick={() => review(s.customerId, "rejected")} disabled={action_id === s.customerId}>Reject</Button>
                              </>
                            ) : (
                              <span className="text-xs text-muted capitalize">{s.status}</span>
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
        </>
      )}
    </div>
  );
}
