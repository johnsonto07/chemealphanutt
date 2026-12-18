"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type ActionState = { error: string | null };

export async function rejectSubmission(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("reject_submission", {
    p_submission_id: String(formData.get("id")),
    p_reason: String(formData.get("reason") ?? ""),
  });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { error: null };
}

export async function reverseRejection(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("reverse_rejection", {
    p_submission_id: String(formData.get("id")),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}

export async function setSessionCancelled(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_session_cancelled", {
    p_session_id: Number(formData.get("id")),
    p_cancelled: formData.get("cancelled") === "true",
  });
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}
