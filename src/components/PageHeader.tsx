import Link from "next/link";
import { ArrowLeft } from "@/components/icons";

// Title row for sub-pages: a back arrow, the title, and an optional action.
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
    <div className="flex min-h-12 items-center gap-2">
      {back && (
        <Link
          href={back.href}
          aria-label={`Back to ${back.label}`}
          className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-raised"
        >
          <ArrowLeft className="h-6 w-6" />
        </Link>
      )}
      <h1 className="min-w-0 flex-1 truncate text-2xl font-bold">{title}</h1>
      {right}
    </div>
  );
}
