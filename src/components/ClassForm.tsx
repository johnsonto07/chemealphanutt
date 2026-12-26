import { WEEKDAYS } from "@/lib/status";
import { input, label, primaryButton } from "@/components/ui";
import SubmitButton from "@/components/SubmitButton";
import QuickFill from "@/components/QuickFill";

export type ClassValues = {
  id?: string;
  code?: string;
  weekdays?: number[];
  start_time?: string;
  end_time?: string;
  first_day?: string;
  last_day?: string;
};

// Add or edit a class. When editing, the first day can't change (past
// lectures depend on it).
export default function ClassForm({
  action,
  values = {},
  back,
  submitLabel,
}: {
  action: (form: FormData) => Promise<void>;
  values?: ClassValues;
  back?: string;
  submitLabel: string;
}) {
  const editing = !!values.id;
  return (
    <form action={action} className="flex flex-col gap-4">
      {values.id && <input type="hidden" name="class_id" value={values.id} />}
      {back && <input type="hidden" name="back" value={back} />}
      {!editing && <QuickFill />}
      <label className="flex flex-col gap-1.5">
        <span className={label}>Name</span>
        <input name="code" className={input} placeholder="e.g. CHEM 12A" maxLength={30} defaultValue={values.code} required />
      </label>
      <fieldset className="flex flex-col gap-1">
        <legend className={`mb-1.5 ${label}`}>Days</legend>
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS.map((d, i) => (
            <label key={d} className="relative">
              <input
                type="checkbox"
                name="weekdays"
                value={i + 1}
                defaultChecked={values.weekdays?.includes(i + 1)}
                className="peer absolute inset-0 opacity-0"
              />
              <span className="flex min-h-11 items-center justify-center rounded-full border border-line bg-background text-xs font-semibold text-muted peer-checked:border-accent peer-checked:bg-accent peer-checked:text-accent-ink peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent">
                {d}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5">
          <span className={label}>Starts</span>
          <input type="time" name="start" className={input} defaultValue={values.start_time?.slice(0, 5)} required />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={label}>Ends</span>
          <input type="time" name="end" className={input} defaultValue={values.end_time?.slice(0, 5)} required />
        </label>
        {!editing && (
          <label className="flex flex-col gap-1.5">
            <span className={label}>First day</span>
            <input type="date" name="first_day" defaultValue={values.first_day} className={input} required />
          </label>
        )}
        <label className="flex flex-col gap-1.5">
          <span className={label}>Last day</span>
          <input type="date" name="last_day" defaultValue={values.last_day ?? "2027-04-30"} className={input} required />
        </label>
      </div>
      <p className="text-xs text-muted">
        Times are Berkeley time. Use the real start time (Berkeley time adds 10 minutes, so a
        &quot;9–10&quot; class is 9:10–10:00). Holidays and spring break are skipped.
        {editing
          ? " Changes apply to future lectures. Past lectures stay as they were."
          : " Use the semester's first day so lecture numbers come out right. Only lectures that haven't started yet are added."}
      </p>
      <SubmitButton className={primaryButton} pendingText="Saving…">
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
