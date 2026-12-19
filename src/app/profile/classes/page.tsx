import Link from "next/link";
import ClassForm from "@/components/ClassForm";
import Notice from "@/components/Notice";
import PageHeader from "@/components/PageHeader";
import SubmitButton from "@/components/SubmitButton";
import { addClass, removeClass } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { type ClassRow, schedule, shortDate } from "@/lib/classes";
import { laDateKey } from "@/lib/time";
import { card, secondaryButton } from "@/components/ui";

export default async function MyClassesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const { error, ok } = await searchParams;
  const { supabase, profile } = await requireUser();

  const { data } = await supabase
    .from("classes")
    .select("id, code, weekdays, start_time, end_time, first_day, last_day")
    .eq("user_id", profile.id)
    .is("removed_at", null)
    .order("code");
  const classes = (data ?? []) as ClassRow[];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="My classes" back={{ href: "/profile", label: "Profile" }} />
      <Notice error={error} ok={ok} />

      {classes.length === 0 ? (
        <div className="py-4 text-center">
          <p className="text-2xl font-bold">No classes yet.</p>
          <p className="mt-1 text-muted">Add the lectures you want to count.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {classes.map((c) => (
            <li key={c.id} className={`${card} flex items-center justify-between gap-3`}>
              <div className="min-w-0">
                <div className="text-lg font-bold">{c.code}</div>
                <div className="text-sm text-muted">{schedule(c)}</div>
                <div className="text-xs text-muted">
                  {shortDate(c.first_day)} to {shortDate(c.last_day)}
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                <Link href={`/profile/classes/${c.id}`} className={secondaryButton}>
                  Edit
                </Link>
                <form action={removeClass}>
                  <input type="hidden" name="class_id" value={c.id} />
                  <SubmitButton
                    confirmMessage={`Delete ${c.code}? Its future lectures are deleted. Past lectures (and misses) stay.`}
                    className={`${secondaryButton} text-danger`}
                  >
                    Delete
                  </SubmitButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}

      <section className={`${card} flex flex-col gap-4`}>
        <h2 className="text-xl font-bold">Add a class</h2>
        <ClassForm action={addClass} values={{ first_day: laDateKey(new Date()) }} submitLabel="Add class" />
      </section>
    </div>
  );
}
