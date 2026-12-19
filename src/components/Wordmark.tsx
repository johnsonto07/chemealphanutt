// "presence" with a small gold pixel sparkle.
export default function Wordmark({ className = "text-3xl" }: { className?: string }) {
  return (
    <span className={`relative inline-flex items-start font-extrabold tracking-tight ${className}`}>
      presence
      <svg viewBox="0 0 5 5" className="ml-0.5 h-[0.42em] w-[0.42em] -translate-y-[0.1em]" aria-hidden shapeRendering="crispEdges">
        <path d="M2 0h1v1H2zM1 1h3v1H1zM0 2h5v1H0zM1 3h3v1H1zM2 4h1v1H2z" fill="var(--accent)" />
        <path d="M2 2h1v1H2z" fill="#fff6dc" />
      </svg>
    </span>
  );
}
