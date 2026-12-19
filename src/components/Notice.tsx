export default function Notice({ error, ok }: { error?: string; ok?: string }) {
  if (error) {
    return (
      <p data-notice="error" className="rounded-xl bg-danger/10 p-3 text-sm text-danger">
        {error}
      </p>
    );
  }
  if (ok) {
    return (
      <p data-notice="ok" className="rounded-xl bg-success/10 p-3 text-sm text-success">
        {ok}
      </p>
    );
  }
  return null;
}
