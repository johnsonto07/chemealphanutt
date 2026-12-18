"use client";

import { useActionState } from "react";
import { rejectSubmission, type ActionState } from "@/app/actions";

export default function RejectForm({ submissionId }: { submissionId: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(rejectSubmission, {
    error: null,
  });

  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={submissionId} />
      <input
        name="reason"
        required
        maxLength={200}
        placeholder="Reason, e.g. these are last week's notes"
        className="rounded-lg border border-neutral-500/50 bg-transparent px-3 py-3"
      />
      <button
        disabled={pending}
        className="rounded-lg border border-red-500 px-4 py-3 font-medium text-red-600 disabled:opacity-50"
      >
        {pending ? "Rejecting..." : "Reject"}
      </button>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
    </form>
  );
}
