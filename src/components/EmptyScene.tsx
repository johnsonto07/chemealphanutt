// An empty state with one of the campus scenes.
export default function EmptyScene({
  src,
  title,
  children,
}: {
  src: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-4 py-4 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        width={768}
        height={512}
        decoding="async"
        className="aspect-[3/2] w-full rounded-2xl object-cover"
      />
      <h2 className="text-xl font-bold">{title}</h2>
      {children}
    </div>
  );
}
