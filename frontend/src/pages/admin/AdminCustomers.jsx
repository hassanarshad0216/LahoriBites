import { useEffect, useMemo, useState } from "react";
import { api, formatRs } from "../../lib/api.js";
import Card from "../../components/ui/Card.jsx";
import Button from "../../components/ui/Button.jsx";
import Input from "../../components/ui/Input.jsx";
import StatusBadge from "../../components/ui/StatusBadge.jsx";
import Modal from "../../components/ui/Modal.jsx";
import LoadingState from "../../components/ui/LoadingState.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";

function fmt_date(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" });
}

function current_month() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

async function download_csv(customer_id, month) {
  const res = await api(`/admin/customers/${customer_id}/khata/export?month=${encodeURIComponent(month)}`);
  const blob = new Blob([res.csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = res.filename || `khata-${month}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return res.count;
}

function DueBadge({ due_status, due_date }) {
  if (!due_date) return <span className="text-xs text-muted">No due date</span>;
  return <StatusBadge status={due_status} label={due_status === "overdue" ? "Overdue" : due_status === "due_soon" ? "Due soon" : "Clear"} />;
}

function LedgerModal({ customer, onClose, onBalanceChange }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ type: "credit", amount: "", note: "" });
  const [saving, setSaving] = useState(false);
  const [form_error, setFormError] = useState("");
  const [month, setMonth] = useState(current_month());
  const [export_error, setExportError] = useState("");
  const [due_date, setDueDate] = useState("");
  const [due_saving, setDueSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api(`/admin/customers/${customer.id}/khata?month=${encodeURIComponent(month)}`);
      setData(res);
      setDueDate(res.customer.dueDate ? String(res.customer.dueDate).slice(0, 10) : "");
    } catch (err) {
      setError(err.message || "Unable to load ledger.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [customer.id, month]);

  const submit = async (event) => {
    event.preventDefault();
    setFormError("");
    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError("Enter a valid amount greater than 0.");
      return;
    }
    if (!form.note.trim()) {
      setFormError("Note is required.");
      return;
    }
    setSaving(true);
    try {
      const res = await api(`/admin/customers/${customer.id}/khata`, {
        method: "POST",
        body: JSON.stringify({ type: form.type, amount, note: form.note.trim() }),
      });
      setForm({ type: "credit", amount: "", note: "" });
      await load();
      onBalanceChange(customer.id, res.balance);
    } catch (err) {
      setFormError(err.message || "Unable to record transaction.");
    } finally {
      setSaving(false);
    }
  };

  const export_month_csv = async () => {
    setExportError("");
    try {
      await download_csv(customer.id, month);
    } catch (err) {
      setExportError(err.message || "Unable to export CSV.");
    }
  };

  const save_due_date = async () => {
    setDueSaving(true);
    setExportError("");
    try {
      await api(`/admin/customers/${customer.id}/khata/due-date`, {
        method: "PATCH",
        body: JSON.stringify({ dueDate: due_date || null }),
      });
      await load();
    } catch (err) {
      setExportError(err.message || "Unable to save due date.");
    } finally {
      setDueSaving(false);
    }
  };

  const balance = data?.customer?.balance ?? customer.balance ?? 0;
  const khata_number = data?.customer?.khataNumber ?? customer.khataNumber;

  return (
    <Modal open={true} title="Khata Ledger" onClose={onClose} width="max-w-6xl">
      {loading && !data ? (
        <LoadingState label="Loading ledger..." />
      ) : error ? (
        <ErrorState title="Unable to load ledger" message={error} onRetry={load} />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 bg-cream border border-border rounded-xl p-4">
            <div>
              <p className="text-sm font-semibold text-ink">{data.customer.name}</p>
              <p className="text-xs text-muted mt-1">{data.customer.email} {data.customer.phone ? `· ${data.customer.phone}` : ""}</p>
              <p className="text-xs text-muted mt-1">Khata #: <span className="font-medium text-ink">{khata_number || "Not assigned"}</span></p>
              <div className="mt-2"><DueBadge due_status={data.customer.dueStatus} due_date={data.customer.dueDate} /></div>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted uppercase tracking-wider">Current Balance</p>
              <p className={`text-2xl font-bold mt-1 ${balance < 0 ? "text-danger" : "text-ink"}`}>{formatRs(balance)}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3 p-4 border border-border rounded-xl bg-white">
            <div className="w-40">
              <Input label="Account month" type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
            </div>
            <Button variant="secondary" onClick={export_month_csv}>Export monthly CSV</Button>
            <div className="w-44 ml-auto">
              <Input label="Due date" type="date" value={due_date} onChange={(event) => setDueDate(event.target.value)} />
            </div>
            <Button variant="outline" onClick={save_due_date} disabled={due_saving}>
              {due_saving ? "Saving..." : due_date ? "Set due date" : "Clear due date"}
            </Button>
            {export_error && <p className="w-full text-xs text-danger">{export_error}</p>}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <div className="lg:col-span-2">
              <h4 className="text-sm font-semibold text-ink mb-3">Add manual entry</h4>
              <form onSubmit={submit} className="space-y-4 bg-white border border-border rounded-xl p-4">
                {form_error && <div className="rounded-lg border border-[#F0D2D6] bg-danger-soft px-3 py-2 text-xs text-danger">{form_error}</div>}
                <label className="block">
                  <span className="block text-sm font-medium text-ink mb-1.5">Type</span>
                  <select
                    value={form.type}
                    onChange={(event) => setForm((prev) => ({ ...prev, type: event.target.value }))}
                    className="w-full rounded-xl border border-border px-4 py-3 text-sm text-ink bg-white outline-none focus:border-accent focus:ring-2 focus:ring-accent/10"
                  >
                    <option value="credit">Credit (top-up)</option>
                    <option value="debit">Debit (charge / spent)</option>
                    <option value="payment">Payment (against balance)</option>
                  </select>
                </label>
                <Input label="Amount (Rs.)" type="number" min="1" step="1" placeholder="e.g. 500" value={form.amount} onChange={(event) => setForm((prev) => ({ ...prev, amount: event.target.value }))} />
                <label className="block">
                  <span className="block text-sm font-medium text-ink mb-1.5">Note</span>
                  <textarea
                    value={form.note}
                    onChange={(event) => setForm((prev) => ({ ...prev, note: event.target.value }))}
                    placeholder="Reason for this entry"
                    rows={3}
                    className="w-full rounded-xl border border-border px-4 py-3 text-sm text-ink bg-white placeholder:text-[#A8A29A] outline-none focus:border-accent focus:ring-2 focus:ring-accent/10 resize-none"
                  />
                </label>
                <Button type="submit" className="w-full" disabled={saving || !khata_number}>
                  {saving ? "Saving..." : "Record transaction"}
                </Button>
                {!khata_number && <p className="text-xs text-muted">Approve the customer to assign a Khata number first.</p>}
              </form>
            </div>

            <div className="lg:col-span-3">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-semibold text-ink">Transaction audit trail</h4>
                <button onClick={load} className="text-xs text-accent font-medium hover:text-accent-hover">Refresh</button>
              </div>
              <div className="border border-border rounded-xl overflow-hidden bg-white">
                <div className="max-h-[360px] overflow-auto">
                  <table className="w-full text-sm min-w-[640px]">
                    <thead className="bg-cream sticky top-0">
                      <tr className="text-left text-xs text-muted uppercase tracking-wider">
                        <th className="px-3 py-3 font-semibold">Date</th>
                        <th className="px-3 py-3 font-semibold">Type</th>
                        <th className="px-3 py-3 font-semibold">Amount</th>
                        <th className="px-3 py-3 font-semibold">Previous</th>
                        <th className="px-3 py-3 font-semibold">New</th>
                        <th className="px-3 py-3 font-semibold">Note</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {(data.transactions || []).length === 0 ? (
                        <tr><td colSpan="6" className="px-3 py-10 text-center text-sm text-muted">No transactions for this month.</td></tr>
                      ) : data.transactions.map((transaction) => (
                        <tr key={transaction.id} className="hover:bg-cream/40">
                          <td className="px-3 py-3 text-muted whitespace-nowrap">{fmt_date(transaction.createdAt)}</td>
                          <td className="px-3 py-3">
                            <StatusBadge status={transaction.type} label={transaction.type} />
                          </td>
                          <td className={`px-3 py-3 font-medium whitespace-nowrap ${transaction.type === "credit" ? "text-success" : "text-danger"}`}>
                            {transaction.type === "credit" ? "+" : "-"}{formatRs(transaction.amount)}
                          </td>
                          <td className="px-3 py-3 text-muted whitespace-nowrap">{formatRs(transaction.previousBalance)}</td>
                          <td className="px-3 py-3 text-ink whitespace-nowrap">{formatRs(transaction.newBalance)}</td>
                          <td className="px-3 py-3 text-muted min-w-[160px]">
                            <div>{transaction.note}</div>
                            {transaction.createdBy?.name && <div className="text-[11px] text-muted/80 mt-0.5">by {transaction.createdBy.name}</div>}
                            <div className="mt-1"><DueBadge due_status={transaction.dueStatus} due_date={transaction.dueDate} /></div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function AdminCustomers({ defaultFilter = "all" }) {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState(defaultFilter);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [ledger_customer, setLedgerCustomer] = useState(null);
  const [action_id, setActionId] = useState(null);
  const [export_customer_id, setExportCustomerId] = useState("");
  const [export_month, setExportMonth] = useState(current_month());
  const [export_error, setExportError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (filter !== "all") params.set("status", filter);
      if (query.trim()) params.set("search", query.trim());
      const res = await api(`/admin/customers?${params.toString()}`);
      setCustomers(res.customers || []);
      if (!export_customer_id && res.customers?.length) setExportCustomerId(res.customers[0].id);
    } catch (err) {
      setError(err.message || "Unable to load customers.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [filter, query]);

  const counts = useMemo(() => ({
    all: customers.length,
    pending: customers.filter((customer) => customer.status === "pending").length,
    approved: customers.filter((customer) => customer.status === "approved").length,
    rejected: customers.filter((customer) => customer.status === "rejected").length,
  }), [customers]);

  const update_status = async (id, status) => {
    setActionId(id);
    setError("");
    try {
      const res = await api(`/admin/customers/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setCustomers((prev) => prev.map((customer) => (customer.id === id ? { ...customer, ...res.customer } : customer)));
    } catch (err) {
      setError(err.message || "Action failed.");
    } finally {
      setActionId(null);
    }
  };

  const on_balance_change = (id, balance) => {
    setCustomers((prev) => prev.map((customer) => (customer.id === id ? { ...customer, balance } : customer)));
  };

  const export_panel_csv = async () => {
    setExportError("");
    if (!export_customer_id) {
      setExportError("Select a customer first.");
      return;
    }
    try {
      await download_csv(export_customer_id, export_month);
    } catch (err) {
      setExportError(err.message || "Unable to export CSV.");
    }
  };

  const on_search_submit = (event) => {
    event.preventDefault();
    setQuery(search);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">{filter === "approved" ? "Khata Management" : "Customers & Approvals"}</h1>
          <p className="text-sm text-muted mt-1">Review registrations, manage customer status, and open khata ledgers.</p>
        </div>
      </div>

      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
          <div className="flex flex-wrap gap-2">
            {[
              ["all", "All"],
              ["pending", "Pending"],
              ["approved", "Approved"],
              ["rejected", "Rejected"],
            ].map(([value, label]) => (
              <button
                key={value}
                onClick={() => setFilter(value)}
                className={`px-4 py-2 rounded-xl text-sm font-medium border transition-colors ${
                  filter === value ? "bg-charcoal text-white border-charcoal" : "bg-white text-muted border-border hover:text-ink hover:bg-cream"
                }`}
              >
                {label} <span className="text-xs opacity-70">({counts[value]})</span>
              </button>
            ))}
          </div>
          <form onSubmit={on_search_submit} className="flex gap-2 w-full lg:w-auto">
            <div className="flex-1 lg:w-72">
              <Input placeholder="Search name, email, phone, khata #" value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
            <Button type="submit" variant="secondary">Search</Button>
          </form>
        </div>

        <div className="mb-5 flex flex-wrap items-end gap-3 p-4 rounded-xl border border-border bg-cream/50">
          <div className="w-full sm:w-64">
            <label className="block text-sm font-medium text-ink mb-1.5">Monthly CSV export</label>
            <select value={export_customer_id} onChange={(event) => setExportCustomerId(event.target.value)} className="w-full rounded-xl border border-border px-4 py-3 text-sm bg-white outline-none focus:border-accent">
              <option value="">Select customer</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>{customer.name} · {customer.khataNumber || "No khata"}</option>
              ))}
            </select>
          </div>
          <div className="w-44">
            <Input label="Month" type="month" value={export_month} onChange={(event) => setExportMonth(event.target.value)} />
          </div>
          <Button variant="secondary" onClick={export_panel_csv}>Export CSV</Button>
          {export_error && <p className="w-full text-xs text-danger">{export_error}</p>}
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-[#F0D2D6] bg-danger-soft px-4 py-3 text-sm text-danger flex justify-between gap-3">
            <span>{error}</span>
            <button onClick={load} className="underline text-xs font-semibold">Retry</button>
          </div>
        )}

        {loading ? (
          <LoadingState label="Loading customers..." />
        ) : customers.length === 0 ? (
          <EmptyState title="No customers found" description="Try a different filter or search term." />
        ) : (
          <div className="overflow-x-auto border border-border rounded-xl">
            <table className="w-full text-sm min-w-[1000px]">
              <thead className="bg-cream">
                <tr className="text-left text-xs text-muted uppercase tracking-wider">
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Phone</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Khata #</th>
                  <th className="px-4 py-3 font-semibold">Balance</th>
                  <th className="px-4 py-3 font-semibold">Due</th>
                  <th className="px-4 py-3 font-semibold">Mess</th>
                  <th className="px-4 py-3 font-semibold">Joined</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-white">
                {customers.map((customer) => (
                  <tr key={customer.id} className="hover:bg-cream/40">
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">{customer.name}</div>
                      <div className="text-xs text-muted mt-0.5">{customer.email}</div>
                    </td>
                    <td className="px-4 py-3 text-muted">{customer.phone || "—"}</td>
                    <td className="px-4 py-3"><StatusBadge status={customer.status} /></td>
                    <td className="px-4 py-3 font-medium text-ink">{customer.khataNumber ? `#${customer.khataNumber}` : <span className="text-muted font-normal">—</span>}</td>
                    <td className="px-4 py-3 font-medium text-ink">{formatRs(customer.balance ?? 0)}</td>
                    <td className="px-4 py-3"><DueBadge due_status={customer.dueStatus} due_date={customer.dueDate} /></td>
                    <td className="px-4 py-3"><StatusBadge status={customer.messStatus} /></td>
                    <td className="px-4 py-3 text-muted whitespace-nowrap">{new Date(customer.createdAt).toLocaleDateString("en-PK", { dateStyle: "medium" })}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        {customer.status === "pending" && (
                          <>
                            <Button size="sm" onClick={() => update_status(customer.id, "approved")} disabled={action_id === customer.id}>
                              {action_id === customer.id ? "..." : "Approve"}
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => update_status(customer.id, "rejected")} disabled={action_id === customer.id}>
                              Reject
                            </Button>
                          </>
                        )}
                        {customer.status === "approved" && (
                          <>
                            <Button size="sm" variant="secondary" onClick={() => setLedgerCustomer(customer)}>Ledger</Button>
                            <Button size="sm" variant="ghost" onClick={() => update_status(customer.id, "rejected")} disabled={action_id === customer.id}>
                              Reject
                            </Button>
                          </>
                        )}
                        {customer.status === "rejected" && (
                          <Button size="sm" variant="outline" onClick={() => update_status(customer.id, "approved")} disabled={action_id === customer.id}>
                            Approve
                          </Button>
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

      {ledger_customer && (
        <LedgerModal
          customer={ledger_customer}
          onClose={() => setLedgerCustomer(null)}
          onBalanceChange={on_balance_change}
        />
      )}
    </div>
  );
}
