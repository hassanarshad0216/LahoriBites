export function LogoMark({ light = false, size = "md" }) {
  const s = size === "lg" ? "w-11 h-11 text-lg" : "w-9 h-9 text-base";
  return (
    <div className="flex items-center gap-3">
      <div className={`${s} rounded-xl bg-accent text-white font-bold flex items-center justify-center shrink-0`}>
        LB
      </div>
      <div className="leading-tight">
        <div className={`font-bold tracking-wide ${light ? "text-white" : "text-ink"} ${size === "lg" ? "text-lg" : "text-[15px]"}`}>
          LAHORI BITES
        </div>
        <div className={`text-[10px] tracking-[0.18em] uppercase ${light ? "text-white/55" : "text-muted"}`}>
          Restaurant Management
        </div>
      </div>
    </div>
  );
}
