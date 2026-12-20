export default function LoadingState({ label = "Loading..." }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-muted">
      <div className="w-9 h-9 border-2 border-border border-t-accent rounded-full animate-spin mb-4" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}
