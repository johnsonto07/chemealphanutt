import Header from "@/components/Header";
import Notice from "@/components/Notice";
import ConfirmButton from "@/components/ConfirmButton";
import { addClass, removeClass } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { WEEKDAYS } from "@/lib/status";
import { laDateKey } from "@/lib/time";
import { card, input, primaryButton, secondaryButton } from "@/components/ui";

type ClassRow = {
  id: string;
  code: string;
  weekdays: number[];
  start_time: string;
  end_time: string;
  first_day: string;
  last_day: string;
};

function hhmm(t: string) {
  const [h, m] = t.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")}${suffix}`;
}

function shortDate(d: string) {
  return new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default async function ClassesPage({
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

  const today = laDateKey(new Date());

  return (
    <div className="flex flex-col gap-6">
      <Header profile={profile} />
      <h1 className="text-2xl font-bold">My classes</h1>
      <Notice error={error} ok={ok} />

      {classes.length === 0 ? (
        <p className="opacity-60">No classes yet. Add the lectures you want to count.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {classes.map((c) => (
            <li key={c.id} className={`${card} flex items-center justify-between gap-3`}>
              <div>
                <div className="font-semibold">{c.code}</div>
                <div className="text-sm opacity-70">
                  {c.weekdays.map((d) => WEEKDAYS[d - 1]).join(" ")} · {hhmm(c.start_time)}–
                  {hhmm(c.end_time)}
                </div>
                <div className="text-xs opacity-60">
                  {shortDate(c.first_day)} to {shortDate(c.last_day)}
                </div>
              </div>
              <form action={removeClass}>
                <input type="hidden" name="class_id" value={c.id} />
                <ConfirmButton
                  message={`Remove ${c.code}? Its future lectures are deleted. Past lectures (and misses) stay.`}
                  className={secondaryButton}
                >
                  Remove
                </ConfirmButton>
              </form>
            </li>
          ))}
        </ul>
      )}

      <form action={addClass} className={`${card} flex flex-col gap-4`}>
        <h2 className="text-lg font-semibold">Add a class</h2>
        <label className="flex flex-col gap-1">
          <span className="text-sm opacity-70">Name</span>
          <input name="code" className={input} placeholder="e.g. CHEM 12A" maxLength={30} required />
        </label>
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-sm opacity-70">Days</legend>
          <div className="grid grid-cols-7 gap-1">
            {WEEKDAYS.map((d, i) => (
              <label key={d} className="flex flex-col items-center gap-1 text-xs">
                <input type="checkbox" name="weekdays" value={i + 1} className="h-6 w-6" />
                {d}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-sm opacity-70">Starts</span>
            <input type="time" name="start" className={input} required />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-sm opacity-70">Ends</span>
            <input type="time" name="end" className={input} required />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-sm opacity-70">First day</span>
            <input type="date" name="first_day" defaultValue={today} className={input} required />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-sm opacity-70">Last day</span>
            <input type="date" name="last_day" defaultValue="2027-04-30" className={input} required />
          </label>
        </div>
        <p className="text-xs opacity-60">
          Times are Berkeley time. Use the real start time (Berkeley time adds 10 minutes, so a
          &quot;9–10&quot; class is 9:10–10:00). Holidays and spring break are skipped. Only
          lectures that haven&apos;t started yet are added.
        </p>
        <button className={primaryButton}>Add class</button>
      </form>
    </div>
  );
}
