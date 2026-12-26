import Notice from "@/components/Notice";
import PageHeader from "@/components/PageHeader";
import { requireUser } from "@/lib/auth";
import { classDateDefaults } from "@/lib/classDefaults";
import { safeNext } from "@/lib/next";
import ImportClasses from "./ImportClasses";

export default async function ImportClassesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; done?: string }>;
}) {
  const { error, done: rawDone } = await searchParams;
  const { supabase, profile } = await requireUser();
  const dates = await classDateDefaults(supabase, profile.id);
  const done = rawDone ? safeNext(rawDone) : undefined;
  const here = done ? `/profile/classes/import?done=${encodeURIComponent(done)}` : "/profile/classes/import";

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Import classes"
        back={done ? { href: done, label: "Add your classes" } : { href: "/profile/classes", label: "My classes" }}
      />
      <Notice error={error} />
      <ImportClasses
        {...dates}
        back={here}
        done={done}
        screenshotReady={!!process.env.ANTHROPIC_API_KEY}
      />
    </div>
  );
}
