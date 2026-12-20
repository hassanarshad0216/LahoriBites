const styles = {
  pending: "bg-gold-soft text-[#8A6820] border border-[#ECDCA8]",
  approved: "bg-success-soft text-success border border-[#CBE6D9]",
  active: "bg-success-soft text-success border border-[#CBE6D9]",
  opted_in: "bg-success-soft text-success border border-[#CBE6D9]",
  preparing: "bg-[#E9F0FA] text-[#2A5C9A] border border-[#C7D9EF]",
  ready: "bg-[#F3EDFA] text-[#6B3FA0] border border-[#DFD0EF]",
  served: "bg-success-soft text-success border border-[#CBE6D9]",
  completed: "bg-success-soft text-success border border-[#CBE6D9]",
  cancelled: "bg-danger-soft text-danger border border-[#F0D2D6]",
  paid: "bg-success-soft text-success border border-[#CBE6D9]",
  verified: "bg-success-soft text-success border border-[#CBE6D9]",
  clear: "bg-success-soft text-success border border-[#CBE6D9]",
  due_soon: "bg-gold-soft text-[#8A6820] border border-[#ECDCA8]",
  credit: "bg-success-soft text-success border border-[#CBE6D9]",
  debit: "bg-danger-soft text-danger border border-[#F0D2D6]",
  payment: "bg-accent-soft text-accent border border-[#F3C9A8]",
  rejected: "bg-danger-soft text-danger border border-[#F0D2D6]",
  overdue: "bg-danger-soft text-danger border border-[#F0D2D6]",
  inactive: "bg-[#F3F3F3] text-muted border border-[#E2E2E2]",
  opted_out: "bg-[#F3F3F3] text-muted border border-[#E2E2E2]",
  paused: "bg-gold-soft text-[#8A6820] border border-[#ECDCA8]",
  low: "bg-danger-soft text-danger border border-[#F0D2D6]",
};

export default function StatusBadge({ status, label, className = "" }) {
  const key = (status || "").toLowerCase();
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold tracking-wide capitalize ${styles[key] || styles.inactive} ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current mr-1.5 opacity-80" />
      {label || String(status || "").replace(/_/g, " ")}
    </span>
  );
}
