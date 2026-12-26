"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/next";

// Every action sends the person back to a page, with ?error= when the
// database refused, so forms work without any client-side code.
function back(path: string, error?: string, ok?: string): never {
  const url = new URL(safeNext(path), "http://x");
  url.searchParams.delete("error");
  url.searchParams.delete("ok");
  if (error) url.searchParams.set("error", error);
  if (ok) url.searchParams.set("ok", ok);
  redirect(url.pathname + url.search);
}

function str(form: FormData, key: string) {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
}

async function rpc(fn: string, args: Record<string, unknown>) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  return { data, error: error?.message };
}

function weekdays(form: FormData) {
  return form.getAll("weekdays").map(Number).filter((n) => n >= 1 && n <= 7);
}

// Classes

export async function addClass(form: FormData) {
  const { error } = await rpc("add_class", {
    p_code: str(form, "code"),
    p_weekdays: weekdays(form),
    p_start: str(form, "start") || null,
    p_end: str(form, "end") || null,
    p_first_day: str(form, "first_day") || null,
    p_last_day: str(form, "last_day") || null,
  });
  revalidatePath("/", "layout");
  back(str(form, "back") || "/profile/classes", error, error ? undefined : "Class added.");
}

// Adds the classes ticked on the import page. Each goes through add_class,
// which checks every field, so this trusts nothing from the browser.
export async function importClasses(form: FormData) {
  const where = str(form, "back") || "/profile/classes/import";
  let rows: unknown;
  try {
    rows = JSON.parse(str(form, "classes"));
  } catch {
    back(where, "Something went wrong. Try again.");
  }
  if (!Array.isArray(rows) || rows.length === 0) back(where, "Tick at least one class to add.");
  if (rows.length > 15) back(where, "Add at most 15 classes at a time.");

  const first = str(form, "first_day") || null;
  const last = str(form, "last_day") || null;
  let added = 0;
  const failed: string[] = [];
  for (const r of rows as Record<string, unknown>[]) {
    const code = typeof r?.code === "string" ? r.code : "";
    const days = Array.isArray(r?.weekdays) ? r.weekdays.filter((d): d is number => Number.isInteger(d)) : [];
    const { error } = await rpc("add_class", {
      p_code: code,
      p_weekdays: days,
      p_start: typeof r?.start === "string" ? r.start : null,
      p_end: typeof r?.end === "string" ? r.end : null,
      p_first_day: first,
      p_last_day: last,
    });
    if (error) failed.push(`${code.slice(0, 30) || "A class"}: ${error}`);
    else added++;
  }
  revalidatePath("/", "layout");
  const ok = added ? `Added ${added} ${added === 1 ? "class" : "classes"}.` : undefined;
  if (failed.length) {
    const msg = `${ok ? `${ok} ` : ""}Couldn't add ${failed.join("; ")}`;
    back(added ? str(form, "done") || "/profile/classes" : where, msg.slice(0, 600));
  }
  back(str(form, "done") || "/profile/classes", undefined, ok);
}

export async function updateClass(form: FormData) {
  const id = str(form, "class_id");
  const { error } = await rpc("update_class", {
    p_class: id,
    p_code: str(form, "code"),
    p_weekdays: weekdays(form),
    p_start: str(form, "start") || null,
    p_end: str(form, "end") || null,
    p_last_day: str(form, "last_day") || null,
  });
  revalidatePath("/", "layout");
  if (error) back(`/profile/classes/${id}`, error);
  back("/profile/classes", undefined, "Class updated.");
}

export async function removeClass(form: FormData) {
  const { error } = await rpc("remove_class", { p_class: str(form, "class_id") });
  revalidatePath("/", "layout");
  back("/profile/classes", error, error ? undefined : "Class removed. Its past lectures still count.");
}

// Lectures

export async function cancelLecture(form: FormData) {
  const { error } = await rpc("cancel_lecture", {
    p_lecture: str(form, "lecture_id"),
    p_reason: str(form, "reason"),
  });
  revalidatePath("/", "layout");
  back(str(form, "back"), error, error ? undefined : "Marked cancelled.");
}

export async function undoCancel(form: FormData) {
  const { error } = await rpc("undo_cancel", { p_lecture: str(form, "lecture_id") });
  revalidatePath("/", "layout");
  back(str(form, "back"), error, error ? undefined : "Cancellation undone.");
}

// Posts

export async function rejectCheckin(form: FormData) {
  const id = str(form, "checkin_id");
  const { error } = await rpc("reject_checkin", { p_checkin: id, p_reason: str(form, "reason") });
  revalidatePath("/", "layout");
  back(`/checkins/${id}`, error, error ? undefined : "Check-in rejected. It counts as a miss.");
}

export async function addComment(form: FormData) {
  const id = str(form, "checkin_id");
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const { error } = await supabase
    .from("checkin_comments")
    .insert({ checkin_id: id, user_id: data?.claims?.sub, body: str(form, "body") });
  revalidatePath("/", "layout");
  back(str(form, "back") || `/checkins/${id}`, error ? "Comment must be 1–300 characters." : undefined);
}

export async function deleteComment(form: FormData) {
  const supabase = await createClient();
  await supabase.from("checkin_comments").delete().eq("id", str(form, "comment_id"));
  revalidatePath("/", "layout");
  back(str(form, "back"));
}

// Groups

export async function createGroup(form: FormData) {
  const { data, error } = await rpc("create_group", {
    p_name: str(form, "name"),
    p_starts_on: str(form, "starts_on") || null,
    p_ends_on: str(form, "ends_on") || null,
    // The database only accepts one of the listed banner ids.
    p_banner: str(form, "banner") || "campanile",
  });
  if (error) back(str(form, "back") || "/profile/groups", error);
  revalidatePath("/", "layout");
  redirect(str(form, "done") ? safeNext(str(form, "done")) : `/groups/${data}`);
}

// Owner only: rename the group and/or change its banner. The database checks
// ownership, so a member posting this form directly gets an error.
export async function updateGroup(form: FormData) {
  const gid = str(form, "group_id");
  const name = form.has("name") ? str(form, "name") : null;
  const banner = form.has("banner") ? str(form, "banner") : null;
  const { error } = await rpc("update_group", { p_group: gid, p_name: name, p_banner: banner });
  if (error) back(str(form, "back") || `/groups/${gid}/edit`, error);
  revalidatePath("/", "layout");
  back(`/groups/${gid}`, undefined, banner && name === null ? "Banner saved." : "Group saved.");
}

export async function joinGroup(form: FormData) {
  // Accept a bare code or a whole invite link.
  const raw = str(form, "code");
  const code = (raw.split("/").filter(Boolean).pop() ?? "").toUpperCase();
  const { data, error } = await rpc("join_group", { p_code: code });
  if (error) back(str(form, "back") || "/profile/groups", error);
  revalidatePath("/", "layout");
  redirect(str(form, "done") ? safeNext(str(form, "done")) : `/groups/${data}`);
}

export async function leaveGroup(form: FormData) {
  const { error } = await rpc("leave_group", { p_group: str(form, "group_id") });
  if (error) back(`/groups/${str(form, "group_id")}`, error);
  revalidatePath("/", "layout");
  back("/", undefined, "You left the group.");
}

export async function removeMember(form: FormData) {
  const gid = str(form, "group_id");
  const { error } = await rpc("remove_member", { p_group: gid, p_user: str(form, "user_id") });
  revalidatePath("/", "layout");
  back(`/groups/${gid}`, error, error ? undefined : "Removed.");
}

export async function resetInvite(form: FormData) {
  const gid = str(form, "group_id");
  const { error } = await rpc("reset_invite", { p_group: gid });
  revalidatePath("/", "layout");
  back(`/groups/${gid}`, error, error ? undefined : "New code made. The old code and link no longer work.");
}

// Friends

export async function requestFriend(form: FormData) {
  const { data, error } = await rpc("request_friend", { p_user: str(form, "user_id") });
  revalidatePath("/", "layout");
  back(str(form, "back"), error, error ? undefined : data === "friends" ? "You're now friends." : "Friend request sent.");
}

export async function acceptFriend(form: FormData) {
  const { error } = await rpc("accept_friend", { p_user: str(form, "user_id") });
  revalidatePath("/", "layout");
  back(str(form, "back") || "/profile/friends", error, error ? undefined : "You're now friends.");
}

export async function removeFriend(form: FormData) {
  const { error } = await rpc("remove_friend", { p_user: str(form, "user_id") });
  revalidatePath("/", "layout");
  back(str(form, "back") || "/profile/friends", error);
}
