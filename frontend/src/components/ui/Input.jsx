export default function Input({
  label,
  error,
  hint,
  className = "",
  id,
  ...props
}) {
  const inputId = id || props.name;
  return (
    <label className={`block ${className}`}>
      {label && (
        <span className="block text-sm font-medium text-ink mb-1.5">{label}</span>
      )}
      <input
        id={inputId}
        className={`w-full rounded-xl border px-4 py-3 text-sm text-ink bg-white placeholder:text-[#A8A29A] outline-none transition
          ${error ? "border-danger focus:ring-2 focus:ring-danger/15" : "border-border focus:border-accent focus:ring-2 focus:ring-accent/10"}`}
        {...props}
      />
      {hint && !error && <span className="mt-1.5 block text-xs text-muted">{hint}</span>}
      {error && <span className="mt-1.5 block text-xs text-danger">{error}</span>}
    </label>
  );
}
