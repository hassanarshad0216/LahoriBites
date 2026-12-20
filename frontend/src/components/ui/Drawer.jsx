export default function Drawer({ open, title, onClose, children, side = "right" }) {
  if (!open) return null;
  const sideClass = side === "right" ? "right-0 top-0 h-full w-full max-w-md" : "left-0 top-0 h-full w-full max-w-md";
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-charcoal/40" onClick={onClose} aria-hidden="true" />
      <div className={`absolute ${sideClass} bg-white border-l border-border shadow-2xl flex flex-col`}>
        <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-4">
          <h3 className="text-lg font-semibold text-ink">{title}</h3>
          <button onClick={onClose} className="text-muted hover:text-ink text-xl leading-none px-1" aria-label="Close">&times;</button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}
