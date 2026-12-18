export default function Notice({ error, ok }: { error?: string; ok?: string }) {
  if (error) {
    return (
      <p data-notice="error" className="rounded-xl bg-red-500/15 p-3 text-sm text-red-300">
        {error}
      </p>
    );
  }
  if (ok) {
    return (
      <p data-notice="ok" className="rounded-xl bg-green-500/15 p-3 text-sm text-green-300">
        {ok}
      </p>
    );
  }
  return null;
}
