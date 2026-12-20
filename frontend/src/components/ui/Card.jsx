export default function Card({ children, className = "", padded = true, ...props }) {
  return (
    <div className={`card-surface ${padded ? "p-6" : ""} ${className}`} {...props}>
      {children}
    </div>
  );
}
