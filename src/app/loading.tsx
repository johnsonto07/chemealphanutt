// Shown right away while a page loads, so tapping a tab feels instant.
export default function Loading() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-label="Loading">
      <div className="h-5 w-24 rounded bg-neutral-500/20" />
      <div className="h-8 w-40 rounded bg-neutral-500/20" />
      <div className="h-20 rounded-xl bg-neutral-500/15" />
      <div className="h-20 rounded-xl bg-neutral-500/15" />
    </div>
  );
}
