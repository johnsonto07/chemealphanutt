import { createGroup, joinGroup } from "@/app/actions";
import SubmitButton from "@/components/SubmitButton";
import { laDateKey } from "@/lib/time";
import { card, input, primaryButton } from "@/components/ui";

// Join with a code, or make a group. `back` is where errors return to;
// `done` (optional) is where to go after success instead of the group page.
export default function GroupForms({ back, done }: { back: string; done?: string }) {
  return (
    <>
      <form action={joinGroup} className={`${card} flex flex-col gap-3`}>
        <h2 className="text-lg font-semibold">Join a group</h2>
        <input type="hidden" name="back" value={back} />
        {done && <input type="hidden" name="done" value={done} />}
        <input
          name="code"
          className={`${input} font-mono uppercase tracking-widest`}
          placeholder="Code, e.g. K7QM"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          required
        />
        <SubmitButton className={primaryButton} pendingText="Joining...">
          Join
        </SubmitButton>
      </form>

      <form action={createGroup} className={`${card} flex flex-col gap-3`}>
        <h2 className="text-lg font-semibold">Make a group</h2>
        <input type="hidden" name="back" value={back} />
        {done && <input type="hidden" name="done" value={done} />}
        <label className="flex flex-col gap-1">
          <span className="text-sm text-muted">Name</span>
          <input name="name" className={input} maxLength={40} required />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-sm text-muted">Starts</span>
            <input type="date" name="starts_on" defaultValue={laDateKey(new Date())} className={input} required />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-sm text-muted">Ends</span>
            <input type="date" name="ends_on" defaultValue="2027-05-14" className={input} required />
          </label>
        </div>
        <p className="text-xs text-muted">Only lectures between these dates count on the leaderboard.</p>
        <SubmitButton className={primaryButton} pendingText="Making group...">
          Make group
        </SubmitButton>
      </form>
    </>
  );
}
