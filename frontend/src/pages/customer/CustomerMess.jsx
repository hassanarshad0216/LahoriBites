import { useEffect, useState } from "react";
import { api, formatRs } from "../../lib/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import Card from "../../components/ui/Card.jsx";
import Button from "../../components/ui/Button.jsx";
import StatusBadge from "../../components/ui/StatusBadge.jsx";
import LoadingState from "../../components/ui/LoadingState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";

const weekdays = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

export default function CustomerMess() {
  const { refresh } = useAuth();
  const [schedule, setSchedule] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [action_error, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [start_day, setStartDay] = useState("monday");
  const [paused_until, setPausedUntil] = useState("");
  const [skips, setSkips] = useState([]);
  const [skip_date, setSkipDate] = useState(new Date().toISOString().slice(0, 10));
  const [skip_note, setSkipNote] = useState("");
  const [saving_skip, setSavingSkip] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [res, skip_res] = await Promise.all([api("/mess/me"), api("/mess/skips")]);
      setSchedule(res.schedule);
      setSkips(skip_res.skips || []);
      setStartDay(res.schedule?.startDay || "monday");
      setPausedUntil(res.schedule?.pausedUntil ? String(res.schedule.pausedUntil).slice(0, 10) : "");
    } catch (err) {
      setError(err.message || "Unable to load your mess schedule.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const update_schedule = async (action) => {
    setSaving(true);
    setActionError("");
    try {
      const res = await api("/mess/schedule", {
        method: "POST",
        body: JSON.stringify({ action, startDay: start_day, pausedUntil: paused_until || null }),
      });
      setSchedule(res.schedule);
      await refresh();
    } catch (err) {
      setActionError(err.message || "Unable to update mess schedule.");
    } finally {
      setSaving(false);
    }
  };

  const skip_meal = async () => {
    setSavingSkip(true);
    setActionError("");
    setNotice("");
    try {
      const res = await api("/mess/skip", {
        method: "POST",
        body: JSON.stringify({ date: skip_date, note: skip_note }),
      });
      setSkipNote("");
      await load();
      await refresh();
      setNotice(`Meal skipped for ${res.skip?.date || skip_date}. Khata adjusted by ${formatRs(res.skip?.amountCredited ?? 0)}.`);
    } catch (err) {
      setActionError(err.message || "Unable to skip meal.");
    } finally {
      setSavingSkip(false);
    }
  };

  const unskip_meal = async (date) => {
    setSavingSkip(true);
    setActionError("");
    setNotice("");
    try {
      await api(`/mess/skip/${date}`, { method: "DELETE" });
      await load();
      await refresh();
      setNotice(`Skip for ${date} was reversed.`);
    } catch (err) {
      setActionError(err.message || "Unable to reverse meal skip.");
    } finally {
      setSavingSkip(false);
    }
  };

  const status = schedule?.status || "opted_out";

  return (
    <div className="space-y-6">
      <div>
        <p className="text-accent text-xs font-semibold tracking-[0.2em] uppercase">Weekly plan</p>
        <h1 className="text-2xl font-bold text-ink mt-1">My Mess Schedule</h1>
        <p className="text-sm text-muted mt-1">Opt in, pause for a few days, or resume whenever you are ready.</p>
      </div>

      {error && <ErrorState title="Unable to load mess schedule" message={error} onRetry={load} />}
      {notice && <div className="rounded-xl border border-[#CBE6D9] bg-success-soft px-4 py-3 text-sm text-success">{notice}</div>}
      {loading ? <LoadingState label="Loading mess schedule..." /> : (
        <>
          <Card className="bg-charcoal text-white border-charcoal">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-white/55">Current status</p>
                <div className="mt-2"><StatusBadge status={status} /></div>
                <p className="text-sm text-white/70 mt-3">
                  {status === "opted_in" ? `Your next serving day is ${schedule?.nextServingDate || "—"}.` : status === "paused" ? "Your mess is paused for upcoming days." : "You are not enrolled in the weekly mess."}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs uppercase tracking-wider text-white/55">Weekly start day</p>
                <p className="text-lg font-bold text-gold capitalize mt-2">{schedule?.startDay || start_day}</p>
              </div>
            </div>
          </Card>

          <Card>
            <h2 className="text-base font-semibold text-ink">Manage your plan</h2>
            <p className="text-xs text-muted mt-1">Changes apply to upcoming days only.</p>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-sm font-medium text-ink mb-1.5">Preferred start day</span>
                <select value={start_day} onChange={(event) => setStartDay(event.target.value)} className="w-full rounded-xl border border-border px-4 py-3 text-sm bg-white outline-none focus:border-accent capitalize">
                  {weekdays.map((day) => <option key={day} value={day}>{day}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="block text-sm font-medium text-ink mb-1.5">Pause until (optional)</span>
                <input type="date" value={paused_until} onChange={(event) => setPausedUntil(event.target.value)}
                  className="w-full rounded-xl border border-border px-4 py-3 text-sm bg-white outline-none focus:border-accent" />
              </label>
            </div>
            {action_error && <div className="mt-4 rounded-lg border border-[#F0D2D6] bg-danger-soft px-3 py-2 text-sm text-danger">{action_error}</div>}
            <div className="mt-6 flex flex-wrap gap-3">
              {status !== "opted_in" && <Button onClick={() => update_schedule("opt_in")} disabled={saving}>Opt in</Button>}
              {status === "paused" && <Button onClick={() => update_schedule("resume")} disabled={saving}>Resume</Button>}
              {status === "opted_in" && <Button variant="secondary" onClick={() => update_schedule("pause")} disabled={saving}>Pause</Button>}
              {status !== "opted_out" && <Button variant="outline" onClick={() => update_schedule("opt_out")} disabled={saving}>Opt out</Button>}
            </div>
          </Card>

          <Card>
            <h2 className="text-base font-semibold text-ink">Skip a meal</h2>
            <p className="text-xs text-muted mt-1">Skipping an opted-in meal credits the meal rate back to your khata.</p>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-sm font-medium text-ink mb-1.5">Date</span>
                <input type="date" value={skip_date} onChange={(event) => setSkipDate(event.target.value)} disabled={status !== "opted_in" || saving_skip}
                  className="w-full rounded-xl border border-border px-4 py-3 text-sm bg-white outline-none focus:border-accent disabled:bg-cream" />
              </label>
              <label className="block">
                <span className="block text-sm font-medium text-ink mb-1.5">Note (optional)</span>
                <input value={skip_note} onChange={(event) => setSkipNote(event.target.value)} placeholder="Reason for skipping" disabled={status !== "opted_in" || saving_skip}
                  className="w-full rounded-xl border border-border px-4 py-3 text-sm bg-white outline-none focus:border-accent disabled:bg-cream" />
              </label>
            </div>
            <Button className="mt-4" onClick={skip_meal} disabled={status !== "opted_in" || saving_skip}>
              {saving_skip ? "Saving..." : "Skip meal"}
            </Button>

            <div className="mt-6 border-t border-border pt-4">
              <h3 className="text-sm font-semibold text-ink">Skipped dates</h3>
              {skips.length === 0 ? (
                <p className="text-xs text-muted mt-2">No skipped meals recorded.</p>
              ) : (
                <div className="mt-3 space-y-2">
                  {skips.map((skip) => (
                    <div key={skip.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
                      <div>
                        <p className="text-sm font-medium text-ink">{skip.date}</p>
                        <p className="text-xs text-muted">{formatRs(skip.amountCredited ?? 0)} credited{skip.note ? ` · ${skip.note}` : ""}</p>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => unskip_meal(skip.date)} disabled={saving_skip}>Undo</Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
