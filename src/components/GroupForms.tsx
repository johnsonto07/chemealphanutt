import { createGroup, joinGroup } from "@/app/actions";
import BannerPicker from "@/components/BannerPicker";
import SubmitButton from "@/components/SubmitButton";
import { laDateKey } from "@/lib/time";
import { card, input, label, primaryButton } from "@/components/ui";

// Join with a code, or make a group. `back` is where errors return to;
// `done` (optional) is where to go after success instead of the group page.
export default function GroupForms({ back, done }: { back: string; done?: string }) {
  return (
    <>
      <form action={joinGroup} className={`${card} flex flex-col gap-3`}>
        <h2 className="text-xl font-bold">Join a group</h2>
        <input type="hidden" name="back" value={back} />
        {done && <input type="hidden" name="done" value={done} />}
        <div className="flex gap-2">
          <input
            name="code"
            aria-label="Group code"
            className={`${input} font-mono uppercase tracking-widest placeholder:font-sans placeholder:normal-case placeholder:tracking-normal`}
            placeholder="Code, e.g. K7QM"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            required
          />
          <SubmitButton
            className="min-h-12 shrink-0 rounded-xl bg-accent px-5 font-bold text-accent-ink disabled:opacity-50"
            pendingText="Joining…"
          >
            Join
          </SubmitButton>
        </div>
      </form>

      <form action={createGroup} className={`${card} flex flex-col gap-4`}>
        <h2 className="text-xl font-bold">Make a group</h2>
        <input type="hidden" name="back" value={back} />
        {done && <input type="hidden" name="done" value={done} />}
        <label className="flex flex-col gap-1.5">
          <span className={label}>Name</span>
          <input name="name" className={input} maxLength={40} required />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className={label}>Starts</span>
            <input type="date" name="starts_on" defaultValue={laDateKey(new Date())} className={input} required />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={label}>Ends</span>
            <input type="date" name="ends_on" defaultValue="2027-05-14" className={input} required />
          </label>
        </div>
        <p className="text-xs text-muted">Only lectures between these dates count on the leaderboard.</p>
        <div className="flex flex-col gap-2">
          <span className={label}>Banner</span>
          <BannerPicker />
          <p className="text-xs text-muted">The owner can change it later.</p>
        </div>
        <SubmitButton className={primaryButton} pendingText="Making group…">
          Make group
        </SubmitButton>
      </form>
    </>
  );
}
