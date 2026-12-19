import Link from "next/link";
import ClassForm from "@/components/ClassForm";
import Notice from "@/components/Notice";
import { addClass } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { schedule, type ClassRow } from "@/lib/classes";
import { safeNext } from "@/lib/next";
import { laDateKey } from "@/lib/time";
import { card, primaryButton, secondaryButton } from "@/components/ui";

// Sign-up step 1 of 2: add classes.
export default async function WelcomeClassesPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; ok?: string }>;
}) {
  const { next: rawNext, error, ok } = await searchParams;
  const { supabase, profile } = await requireUser();
  const next = rawNext ? safeNext(rawNext) : null;
  const here = next ? `/welcome/classes?next=${encodeURIComponent(next)}` : "/welcome/classes";
  // An invite link skips the group step: the person is about to join one.
  const continueTo = next && next !== "/" ? next : "/welcome/group";

  const { data } = await supabase
    .from("classes")
    .select("id, code, weekdays, start_time, end_time, first_day, last_day")
    .eq("user_id", profile.id)
    .is("removed_at", null)
    .order("code");
  const classes = (data ?? []) as ClassRow[];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm font-semibold text-accent">Step 1 of 2</p>
        <h1 className="mt-1 text-3xl font-extrabold">Add your classes</h1>
        <p className="text-sm text-muted">Add each lecture you want to count. You can change these later in Profile.</p>
      </div>
      <Notice error={error} ok={ok} />

      {classes.length > 0 && (
        <ul className={`${card} flex flex-col divide-y divide-line py-1`}>
          {classes.map((c) => (
            <li key={c.id} className="py-2">
              <span className="font-semibold">{c.code}</span>{" "}
              <span className="text-sm text-muted">{schedule(c)}</span>
            </li>
          ))}
        </ul>
      )}

      <section className={`${card} flex flex-col gap-3`}>
        <h2 className="text-xl font-bold">{classes.length ? "Add another class" : "Add a class"}</h2>
        <ClassForm action={addClass} values={{ first_day: laDateKey(new Date()) }} back={here} submitLabel="Add class" />
      </section>

      <Link href={continueTo} className={classes.length ? primaryButton : `${secondaryButton} min-h-12 w-full text-base`}>
        {classes.length ? "Continue" : "Skip for now"}
      </Link>
    </div>
  );
}
