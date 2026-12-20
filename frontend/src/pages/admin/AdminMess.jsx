import { useEffect, useState } from "react";
import { api, formatRs } from "../../lib/api.js";
import Card from "../../components/ui/Card.jsx";
import Button from "../../components/ui/Button.jsx";
import StatusBadge from "../../components/ui/StatusBadge.jsx";
import LoadingState from "../../components/ui/LoadingState.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";

const weekdays = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

export default function AdminMess() {
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status_filter, setStatusFilter] = useState("all");
  const [action_id, setActionId] = useState(null);
  const [headcount, setHeadcount] = useState(null);
  const [headcount_date, setHeadcountDate] = useState(new Date().toISOString().slice(0, 10));

  const load = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const date = headcount_date || new Date().toISOString().slice(0, 10);
      const [res, summary] = await Promise.all([
        api("/admin/mess"),
        api(`/admin/mess/headcount?date=${date}`),
      ]);
      setSchedules(res.schedules || []);
      setHeadcount(summary);
    } catch (err) {
      setError(err.message || "Unable to load mess schedules.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(() => load({ silent: true }), 5000);
    return () => clearInterval(timer);
  }, [headcount_date]);

  const update_status = async (customer_id, status) => {
    setActionId(customer_id);
    setError("");
    try {
      const res = await api(`/admin/mess/${customer_id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setSchedules((prev) => prev.map((schedule) => (
        schedule.customerId === customer_id ? res.schedule : schedule
      )));
      await load();
    } catch (err) {
      setError(err.message || "Unable to update mess status.");
    } finally {
      setActionId(null);
    }
  };

  const counts = {
    opted_in: schedules.filter((schedule) => schedule.status === "opted_in").length,
    paused: schedules.filter((schedule) => schedule.status === "paused").length,
    opted_out: schedules.filter((schedule) => schedule.status === "opted_out").length,
  };
  const shown = status_filter === "all" ? schedules : schedules.filter((schedule) => schedule.status === status_filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">Mess Management</h1>
          <p className="text-sm text-muted mt-1">See who is on the weekly mess plan and manage opt-in, pause and resume.</p>
        </div>
        <button onClick={load} className="text-sm text-accent font-medium hover:text-accent-hover">Refresh</button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          ["Opted in", counts.opted_in, "active"],
          ["Paused", counts.paused, "paused"],
          ["Opted out", counts.opted_out, "inactive"],
        ].map(([label, value, tone]) => (
          <Card key={label} className="flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted font-semibold">{label}</p>
              <p className="text-2xl font-bold text-ink mt-1">{value}</p>
            </div>
            <StatusBadge status={tone} label={label} />
          </Card>
        ))}
      </div>

      <Card>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-ink">Daily headcount</h2>
            <p className="text-xs text-muted mt-1">Opted-in customers minus skipped meals for the selected date.</p>
          </div>
          <label className="block">
            <span className="block text-xs font-medium text-muted mb-1">Date</span>
            <input type="date" value={headcount_date} onChange={(event) => setHeadcountDate(event.target.value)}
              className="rounded-xl border border-border px-3 py-2 text-sm bg-white outline-none focus:border-accent" />
          </label>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-5">
          {[
            ["Opted in", headcount?.counts?.optedIn ?? 0],
            ["Skipped", headcount?.counts?.skipped ?? 0],
            ["Present", headcount?.counts?.present ?? 0],
            ["Paused", headcount?.counts?.paused ?? 0],
            ["Opted out", headcount?.counts?.optedOut ?? 0],
            ["Est. charge", formatRs(headcount?.estimatedChargePKR ?? 0)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-border bg-cream px-3 py-3">
              <p className="text-[10px] uppercase tracking-wider text-muted font-semibold">{label}</p>
              <p className="text-lg font-bold text-ink mt-1">{value}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted mt-3">
          Meal rate: {formatRs(headcount?.mealRatePKR ?? 0)} · {headcount?.date || headcount_date}
        </p>
      </Card>

      <Card padded={false}>
        <div className="px-6 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {["all", "opted_in", "paused", "opted_out"].map((status) => (
              <button key={status} onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${status_filter === status ? "bg-charcoal text-white border-charcoal" : "bg-white text-muted border-border hover:text-ink"}`}>
                {status.replace("_", " ")}
              </button>
            ))}
          </div>
          <span className="text-xs text-muted capitalize">Start day: {weekdays[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1]}</span>
        </div>

        {error && <div className="m-6 rounded-xl border border-[#F0D2D6] bg-danger-soft px-4 py-3 text-sm text-danger flex justify-between gap-3"><span>{error}</span><button onClick={() => load()} className="underline font-semibold">Retry</button></div>}
        {error && !loading && schedules.length === 0 && <div className="p-6"><ErrorState title="Unable to load mess schedules" message={error} onRetry={() => load()} /></div>}
        {loading ? <LoadingState label="Loading mess schedules..." /> : shown.length === 0 ? (
          <div className="p-6"><EmptyState title="No mess schedules" description="Approved customers appear here automatically." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[900px]">
              <thead className="bg-cream">
                <tr className="text-left text-xs text-muted uppercase tracking-wider">
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Skipped</th>
                  <th className="px-4 py-3 font-semibold">Start day</th>
                  <th className="px-4 py-3 font-semibold">Next serving</th>
                  <th className="px-4 py-3 font-semibold">Paused until</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-white">
                {shown.map((schedule) => (
                  <tr key={schedule.customerId} className="hover:bg-cream/40">
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">{schedule.customer?.name || "—"}</div>
                      <div className="text-xs text-muted mt-0.5">{schedule.customer?.email}</div>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={schedule.status} /></td>
                    <td className="px-4 py-3">
                      {headcount?.members?.find((member) => member.id === schedule.customerId)?.skipped ? (
                        <StatusBadge status="cancelled" label="Skipped" />
                      ) : (
                        <span className="text-xs text-muted">No</span>
                      )}
                    </td>
                    <td className="px-4 py-3 capitalize text-muted">{schedule.startDay}</td>
                    <td className="px-4 py-3 text-ink">{schedule.nextServingDate || "—"}</td>
                    <td className="px-4 py-3 text-muted">{schedule.pausedUntil ? String(schedule.pausedUntil).slice(0, 10) : "—"}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end flex-wrap gap-2">
                        {schedule.status !== "opted_in" && (
                          <Button size="sm" onClick={() => update_status(schedule.customerId, "opted_in")} disabled={action_id === schedule.customerId}>Opt in</Button>
                        )}
                        {schedule.status === "opted_in" && (
                          <Button size="sm" variant="secondary" onClick={() => update_status(schedule.customerId, "paused")} disabled={action_id === schedule.customerId}>Pause</Button>
                        )}
                        {schedule.status === "paused" && (
                          <Button size="sm" onClick={() => update_status(schedule.customerId, "opted_in")} disabled={action_id === schedule.customerId}>Resume</Button>
                        )}
                        {schedule.status !== "opted_out" && (
                          <Button size="sm" variant="ghost" onClick={() => update_status(schedule.customerId, "opted_out")} disabled={action_id === schedule.customerId}>Opt out</Button>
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
