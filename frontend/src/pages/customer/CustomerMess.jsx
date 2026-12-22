import { useEffect, useMemo, useState } from "react";
import { api, formatRs } from "../../lib/api.js";
import Card from "../../components/ui/Card.jsx";
import Button from "../../components/ui/Button.jsx";
import Input from "../../components/ui/Input.jsx";
import StatusBadge from "../../components/ui/StatusBadge.jsx";
import LoadingState from "../../components/ui/LoadingState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";

const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const DAY_LABELS = { monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday", thursday: "Thursday", friday: "Friday", saturday: "Saturday", sunday: "Sunday" };

function todayYmd() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function currentMonth() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}
function addDays(ymd, days) {
  const d = new Date(`${ymd}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function CustomerMess() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [saving, setSaving] = useState(false);
  const [schedule, setSchedule] = useState(null);
  const [menu, setMenu] = useState([]);
  const [mealRate, setMealRate] = useState(0);

  const [month, setMonth] = useState(currentMonth());
  const [startDate, setStartDate] = useState(todayYmd());
  const [paymentMethod, setPaymentMethod] = useState("easypaisa");
  const [paymentReference, setPaymentReference] = useState("");
  const [note, setNote] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api("/mess/me");
      setSchedule(res.schedule);
      setMenu(res.menu || []);
      setMealRate(res.mealRatePKR || 0);
    } catch (err) {
      setError(err.message || "Unable to load mess details.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const endDate = useMemo(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return "";
    return addDays(startDate, 29);
  }, [startDate]);

  const totalAmount = useMemo(() => Math.round((Number(mealRate) || 0) * 30 * 100) / 100, [mealRate]);

  const monthMismatch = useMemo(() => {
    if (!/^\d{4}-\d{2}$/.test(month) || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return false;
    return startDate.slice(0, 7) !== month;
  }, [month, startDate]);

  const submit = async (e) => {
    e.preventDefault();
    setActionError("");
    setNotice("");
    if (monthMismatch) { setActionError("Start date must fall within the selected month."); return; }
    if (paymentMethod !== "cash" && !paymentReference.trim()) { setActionError("Transaction/reference ID is required for online payment."); return; }
    setSaving(true);
    try {
      const res = await api("/mess/request", {
        method: "POST",
        body: JSON.stringify({ month, startDate, paymentMethod, paymentReference: paymentReference.trim(), note: note.trim() }),
      });
      setSchedule(res.schedule);
      setNotice(res.message || "Mess request submitted.");
      setPaymentReference("");
      setNote("");
    } catch (err) {
      setActionError(err.message || "Unable to submit mess request.");
    } finally {
      setSaving(false);
    }
  };

  const cancel = async () => {
    setActionError("");
    setNotice("");
    setSaving(true);
    try {
      const res = await api("/mess/cancel", { method: "POST" });
      setSchedule(res.schedule);
      setNotice(res.message || "Request cancelled.");
    } catch (err) {
      setActionError(err.message || "Unable to cancel request.");
    } finally {
      setSaving(false);
    }
  };

  const status = schedule?.status || "none";
  const canRequest = status === "none" || status === "rejected" || status === "cancelled" || (status === "approved" && schedule?.endDate && schedule.endDate < todayYmd());

  return (
    <div className="space-y-6">
      <div>
        <p className="text-accent text-xs font-semibold tracking-[0.2em] uppercase">Mess</p>
        <h1 className="text-2xl font-bold text-ink mt-1">Monthly Mess</h1>
        <p className="text-sm text-muted mt-1">View the day-wise menu and request a 30-day mess subscription. Attendance is optional.</p>
      </div>

      {error && <ErrorState title="Unable to load mess" message={error} onRetry={load} />}
      {notice && <div className="rounded-xl border border-[#CBE6D9] bg-success-soft px-4 py-3 text-sm text-success">{notice}</div>}
      {actionError && <div className="rounded-xl border border-[#F0D2D6] bg-danger-soft px-4 py-3 text-sm text-danger">{actionError}</div>}

      {loading ? <LoadingState label="Loading mess..." /> : (
        <>
          <Card>
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="text-base font-semibold text-ink">Day-wise Mess Menu</h2>
                <p className="text-xs text-muted mt-1">Menu for each day of the week (Monday–Sunday).</p>
              </div>
            </div>
            {menu.length === 0 ? <EmptyState title="Menu not available" description="The admin hasn't set the mess menu yet." /> : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {WEEKDAYS.map((day) => {
                  const d = menu.find((x) => x.day === day);
                  const items = d?.items || [];
                  return (
                    <div key={day} className="rounded-xl border border-border bg-cream/40 p-4">
                      <p className="text-sm font-semibold text-ink">{DAY_LABELS[day]}</p>
                      {items.length === 0 ? (
                        <p className="text-xs text-muted mt-2">No items set</p>
                      ) : (
                        <ul className="mt-2 space-y-1">
                          {items.map((item, idx) => (
                            <li key={idx} className="text-xs text-muted flex gap-2">
                              <span className="text-accent">•</span>
                              <span><span className="text-ink">{item.name}</span>{item.note ? <span className="text-muted"> ({item.note})</span> : null}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <h2 className="text-base font-semibold text-ink">Request Monthly Mess (30 days)</h2>
              <p className="text-xs text-muted mt-1">Select month and start date. Period and total are calculated automatically.</p>

              {!canRequest && status === "pending" && (
                <div className="mt-4 rounded-xl border border-[#ECDCA8] bg-gold-soft px-4 py-3 text-sm text-[#7A5A14]">
                  You already have a pending request. Wait for admin approval or cancel it.
                </div>
              )}
              {!canRequest && status === "approved" && (
                <div className="mt-4 rounded-xl border border-[#CBE6D9] bg-success-soft px-4 py-3 text-sm text-success">
                  Your mess subscription is active ({schedule?.startDate} to {schedule?.endDate}).
                </div>
              )}

              <form onSubmit={submit} className="mt-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block">
                    <span className="block text-sm font-medium text-ink mb-1.5">Month</span>
                    <input type="month" value={month} onChange={(e) => setMonth(e.target.value)}
                      className="w-full rounded-xl border border-border px-4 py-3 text-sm bg-white outline-none focus:border-accent" disabled={!canRequest || saving} />
                  </label>
                  <label className="block">
                    <span className="block text-sm font-medium text-ink mb-1.5">Start date</span>
                    <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)}
                      className="w-full rounded-xl border border-border px-4 py-3 text-sm bg-white outline-none focus:border-accent" disabled={!canRequest || saving} />
                  </label>
                </div>

                <div className="rounded-xl border border-border bg-cream/50 p-4 text-sm space-y-2">
                  <div className="flex justify-between"><span className="text-muted">Period</span><span className="font-medium text-ink">{startDate || "-"} → {endDate || "-"} (30 days)</span></div>
                  <div className="flex justify-between"><span className="text-muted">Daily rate</span><span className="font-medium text-ink">{formatRs(mealRate)}</span></div>
                  <div className="flex justify-between"><span className="text-muted">Total (30 days)</span><span className="font-bold text-accent">{formatRs(totalAmount)}</span></div>
                  {monthMismatch && <p className="text-xs text-danger">Start date must be within the selected month.</p>}
                </div>

                <label className="block">
                  <span className="block text-sm font-medium text-ink mb-1.5">Payment method</span>
                  <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full rounded-xl border border-border px-4 py-3 text-sm bg-white outline-none focus:border-accent" disabled={!canRequest || saving}>
                    <option value="easypaisa">Easypaisa (online)</option>
                    <option value="jazzcash">JazzCash (online)</option>
                    <option value="bank">Bank Transfer (online)</option>
                    <option value="card">Card (online)</option>
                    <option value="cash">Cash at counter</option>
                  </select>
                </label>

                <Input label={paymentMethod === "cash" ? "Reference (optional for cash)" : "Transaction / Reference ID"}
                  placeholder={paymentMethod === "cash" ? "Optional" : "e.g. TXN123456"}
                  value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} disabled={!canRequest || saving} />

                <label className="block">
                  <span className="block text-sm font-medium text-ink mb-1.5">Note (optional)</span>
                  <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} disabled={!canRequest || saving}
                    className="w-full rounded-xl border border-border px-4 py-3 text-sm bg-white outline-none focus:border-accent resize-none" placeholder="Any note for admin" />
                </label>

                <div className="flex flex-wrap gap-3">
                  <Button type="submit" disabled={!canRequest || saving || monthMismatch}>{saving ? "Submitting..." : "Submit request & pay"}</Button>
                  {status === "pending" && <Button type="button" variant="outline" onClick={cancel} disabled={saving}>Cancel request</Button>}
                </div>
                <p className="text-[11px] text-muted">Online payments are marked for admin verification. Cash is paid at counter. Admin will approve/reject your request.</p>
              </form>
            </Card>

            <Card>
              <h2 className="text-base font-semibold text-ink">Your subscription request</h2>
              <p className="text-xs text-muted mt-1">Latest request details and approval status.</p>
              {!schedule || status === "none" ? (
                <div className="mt-4"><EmptyState title="No request yet" description="Submit a monthly mess request to get started." /></div>
              ) : (
                <div className="mt-4 space-y-3 text-sm">
                  <div className="flex justify-between gap-4"><span className="text-muted">Status</span><StatusBadge status={schedule.status} /></div>
                  <div className="flex justify-between gap-4"><span className="text-muted">Month</span><span className="font-medium text-ink">{schedule.month || "-"}</span></div>
                  <div className="flex justify-between gap-4"><span className="text-muted">Period</span><span className="font-medium text-ink text-right">{schedule.startDate} → {schedule.endDate}</span></div>
                  <div className="flex justify-between gap-4"><span className="text-muted">Duration</span><span className="font-medium text-ink">{schedule.totalDays} days</span></div>
                  <div className="flex justify-between gap-4"><span className="text-muted">Daily rate</span><span className="font-medium text-ink">{formatRs(schedule.dailyRatePKR)}</span></div>
                  <div className="flex justify-between gap-4"><span className="text-muted">Total amount</span><span className="font-bold text-accent">{formatRs(schedule.amountPKR)}</span></div>
                  <div className="flex justify-between gap-4"><span className="text-muted">Payment method</span><span className="font-medium text-ink capitalize">{schedule.paymentMethod || "-"}</span></div>
                  <div className="flex justify-between gap-4"><span className="text-muted">Reference</span><span className="font-medium text-ink break-all text-right">{schedule.paymentReference || "-"}</span></div>
                  <div className="flex justify-between gap-4"><span className="text-muted">Payment status</span><StatusBadge status={schedule.paymentStatus === "paid" ? "completed" : schedule.paymentStatus === "pending_verification" ? "pending" : "cancelled"} label={schedule.paymentStatus || "unpaid"} /></div>
                  {schedule.note && <div className="flex justify-between gap-4"><span className="text-muted">Note</span><span className="font-medium text-ink text-right">{schedule.note}</span></div>}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
