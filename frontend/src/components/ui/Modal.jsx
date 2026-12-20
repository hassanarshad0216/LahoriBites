export default function Modal({ open, title, onClose, children, footer, width = "max-w-lg" }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-charcoal/50" onClick={onClose} aria-hidden="true" />
      <div className={`relative w-full ${width} card-surface p-0 overflow-hidden`}>
        <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-4">
          <h3 className="text-lg font-semibold text-ink">{title}</h3>
          <button onClick={onClose} className="text-muted hover:text-ink text-xl leading-none px-1" aria-label="Close">
            &times;
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-border bg-cream/50 flex justify-end gap-3">{footer}</div>}
      </div>
    </div>
  );
}
