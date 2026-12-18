// Profile photo, or the first letter of the username when there isn't one.
export default function Avatar({
  url,
  username,
  size = 36,
}: {
  url?: string | null;
  username: string;
  size?: number;
}) {
  const style = { width: size, height: size, fontSize: size * 0.42 };
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" style={style} className="shrink-0 rounded-full bg-card object-cover" />;
  }
  return (
    <span
      style={style}
      className="flex shrink-0 items-center justify-center rounded-full border border-line bg-card font-semibold uppercase text-muted"
      aria-hidden="true"
    >
      {username.slice(0, 1)}
    </span>
  );
}
