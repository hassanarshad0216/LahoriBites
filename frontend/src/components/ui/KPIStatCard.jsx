export default function KPIStatCard({ label, value, note, icon, tone = "accent" }) {
  const tones = {
    accent: "bg-accent-soft text-accent",
    gold: "bg-gold-soft text-[#A07A1A]",
    danger: "bg-danger-soft text-danger",
    neutral: "bg-cream-dark text-ink",
  };
  return (
    <div className="card-surface p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wide uppercase text-muted">{label}</p>
          <p className="mt-2 text-2xl font-bold text-ink tracking-tight">{value}</p>
          {note && <p className="mt-2 text-xs text-muted">{note}</p>}
        </div>
        {icon && (
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${tones[tone] || tones.accent}`}>
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
