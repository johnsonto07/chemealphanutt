import Avatar from "@/components/Avatar";

export type Face = { url: string | null; username: string };

// Overlapping member photos, with "+N" when there are more than `max`.
export default function AvatarStack({ faces, total, size = 40, max = 4 }: { faces: Face[]; total?: number; size?: number; max?: number }) {
  const shown = faces.slice(0, max);
  const extra = (total ?? faces.length) - shown.length;
  if (!shown.length) return null;
  return (
    <div className="flex items-center" aria-hidden="true">
      {shown.map((f, i) => (
        <span key={i} style={{ marginLeft: i ? -size * 0.28 : 0 }} className="rounded-full">
          <Avatar url={f.url} username={f.username} size={size} ring />
        </span>
      ))}
      {extra > 0 && (
        <span
          style={{ width: size, height: size, marginLeft: -size * 0.28, fontSize: size * 0.32 }}
          className="flex items-center justify-center rounded-full bg-raised font-bold text-foreground ring-2 ring-[#f5f5f7]/90"
        >
          +{extra}
        </span>
      )}
    </div>
  );
}
