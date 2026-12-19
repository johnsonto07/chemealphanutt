// Profile photo, or the first letter of the username when there isn't one.
export default function Avatar({
  url,
  username,
  size = 36,
  ring = false,
}: {
  url?: string | null;
  username: string;
  size?: number;
  ring?: boolean;
}) {
  const style = { width: size, height: size, fontSize: size * 0.42 };
  const ringCls = ring ? "ring-2 ring-[#f5f5f7]/90" : "";
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" style={style} className={`shrink-0 rounded-full bg-raised object-cover ${ringCls}`} />;
  }
  return (
    <span
      style={style}
      className={`flex shrink-0 items-center justify-center rounded-full border border-line bg-raised font-bold uppercase text-muted ${ringCls}`}
      aria-hidden="true"
    >
      {username.slice(0, 1)}
    </span>
  );
}
