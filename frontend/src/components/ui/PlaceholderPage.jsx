export default function PlaceholderPage({ title, description }) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-ink">{title}</h1>
        <p className="text-sm text-muted mt-1">{description}</p>
      </div>
      <div className="card-surface p-10 text-center">
        <div className="w-14 h-14 rounded-2xl bg-cream-dark text-accent flex items-center justify-center mx-auto mb-4">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>
        </div>
        <h2 className="text-lg font-semibold text-ink">Coming in next phases</h2>
        <p className="text-sm text-muted mt-2 max-w-md mx-auto">This module is part of the Lahori Bites roadmap and will be built in an upcoming phase. The navigation and layout are ready.</p>
      </div>
    </div>
  );
}
