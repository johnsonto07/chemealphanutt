export default function Notice({ error, ok }: { error?: string; ok?: string }) {
  if (error) return <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-600">{error}</p>;
  if (ok) return <p className="rounded-lg bg-green-500/10 p-3 text-sm text-green-700">{ok}</p>;
  return null;
}
