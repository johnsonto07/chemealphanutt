import AvatarStack, { type Face } from "@/components/AvatarStack";
import { bannerLabel, bannerSrc } from "@/lib/banners";

export function memberLabel(n: number) {
  return `${n} ${n === 1 ? "member" : "members"}`;
}

// A group's pixel-art banner. The image is decorative: the group name is
// always shown as text next to or over it.
export function BannerImage({ banner, className = "", eager = false }: { banner: string | null | undefined; className?: string; eager?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={bannerSrc(banner)}
      alt=""
      title={bannerLabel(banner)}
      width={704}
      height={289}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className={`h-full w-full object-cover ${className}`}
    />
  );
}

// Banner with member photos, name and count over a dark bottom gradient.
// Used by My groups, the group editor and the banner picker.
export default function GroupCover({
  banner,
  name,
  members,
  faces,
  eager,
  children,
}: {
  banner: string | null | undefined;
  name: string;
  members: number;
  faces: Face[];
  eager?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className="relative aspect-[704/360] w-full overflow-hidden rounded-2xl border border-line bg-raised">
      <BannerImage banner={banner} eager={eager} />
      <div className="absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-black/85 via-black/45 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 flex items-end gap-3 p-3">
        <AvatarStack faces={faces} total={members} size={44} max={3} />
        <div className="min-w-0 pb-0.5 leading-tight">
          <p className="truncate text-lg font-bold text-white drop-shadow">{name}</p>
          <p className="text-sm text-white/80">{memberLabel(members)}</p>
        </div>
      </div>
      {children}
    </div>
  );
}
