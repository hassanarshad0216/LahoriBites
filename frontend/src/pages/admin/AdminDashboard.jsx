import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import { api, formatRs } from "../../lib/api.js";
import Card from "../../components/ui/Card.jsx";
import KPIStatCard from "../../components/ui/KPIStatCard.jsx";
import StatusBadge from "../../components/ui/StatusBadge.jsx";

export default function AdminDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState({ pending: 0, khata: 0, topups: 0 });

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [customers, topups] = await Promise.all([
          api("/admin/customers"),
          api("/admin/topups?status=pending"),
        ]);
        if (!mounted) return;
        const list = customers.customers || [];
        setStats({
          pending: list.filter((c) => c.status === "pending").length,
          khata: list.filter((c) => c.status === "approved" && c.khataNumber).length,
          topups: (topups.requests || []).length,
        });
      } catch {
        /* keep defaults */
      }
    })();
    return () => { mounted = false; };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted mt-1">Welcome back, {user?.name}. Here&apos;s your restaurant overview.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KPIStatCard label="Today's Orders" value="-" note="Connect billing module" tone="accent"
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/></svg>} />
        <KPIStatCard label="Pending Registrations" value={String(stats.pending)} note="Awaiting your review" tone="gold"
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><path d="M20 8v6M23 11h-6"/></svg>} />
        <KPIStatCard label="Active Khata Accounts" value={String(stats.khata)} note="Approved customers with khata" tone="neutral"
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M21 12V7.5A2.5 2.5 0 0 0 18.5 5h-13A2.5 2.5 0 0 0 3 7.5v9A2.5 2.5 0 0 0 5.5 19h13a2.5 2.5 0 0 0 2.5-2.5V15"/><path d="M16 12h6v4h-6a2 2 0 1 1 0-4Z"/></svg>} />
        <KPIStatCard label="Pending Top-ups" value={String(stats.topups)} note="Payment requests to review" tone="accent"
          icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 5v14M5 12h14"/><circle cx="12" cy="12" r="9"/></svg>} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-ink">Operations Overview</h2>
              <p className="text-sm text-muted mt-1">Key modules and what they handle.</p>
            </div>
            <StatusBadge status="active" label="Live" />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            {[
              ["Customers & Khata", "Approve registrations, manage udhaar ledgers, due dates, and statements."],
              ["Top-ups & Payments", "Review cash/online top-up requests and confirm Easypaisa payments."],
              ["Menu & Mess", "Manage items, pricing/margins, daily availability, and monthly mess plans."],
              ["QR & POS", "Scan-to-charge khata QR flow and in-house billing/point of sale."],
            ].map(([title, desc]) => (
              <div key={title} className="rounded-xl border border-border bg-cream/40 p-4 hover:bg-cream/70 transition-colors">
                <p className="text-sm font-semibold text-ink">{title}</p>
                <p className="text-xs text-muted mt-1.5 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-ink">Signed-in Admin</h2>
          <p className="text-sm text-muted mt-1">Authenticated session details.</p>
          <div className="mt-5 space-y-4">
            <div className="flex justify-between gap-4 text-sm"><span className="text-muted">Name</span><span className="font-medium text-ink text-right">{user?.name}</span></div>
            <div className="flex justify-between gap-4 text-sm"><span className="text-muted">Email</span><span className="font-medium text-ink text-right break-all">{user?.email}</span></div>
            <div className="flex justify-between gap-4 text-sm"><span className="text-muted">Role</span><span className="font-medium text-ink capitalize">{user?.role}</span></div>
            <div className="flex justify-between gap-4 text-sm"><span className="text-muted">Status</span><StatusBadge status={user?.status || "approved"} /></div>
          </div>
          <div className="mt-6 rounded-xl bg-charcoal text-white p-4">
            <p className="text-xs text-white/50 uppercase tracking-wider">Security note</p>
            <p className="text-sm mt-2 text-white/85 leading-relaxed">Profit, cost price, and margin data are restricted to admin APIs only.</p>
          </div>
        </Card>
      </div>
    </div>
  );
}
