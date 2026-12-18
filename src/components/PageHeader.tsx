import Link from "next/link";

// Title row for pages. Sub-pages get a back link instead of a header bar.
export default function PageHeader({
  title,
  back,
  right,
}: {
  title: React.ReactNode;
  back?: { href: string; label: string };
  right?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      {back && (
        <Link href={back.href} className="text-sm text-muted">
          ‹ {back.label}
        </Link>
      )}
      <div className="flex items-center justify-between gap-3">
        <h1 className="truncate text-2xl font-bold">{title}</h1>
        {right}
      </div>
    </div>
  );
}
