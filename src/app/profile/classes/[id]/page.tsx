import { notFound } from "next/navigation";
import ClassForm from "@/components/ClassForm";
import Notice from "@/components/Notice";
import PageHeader from "@/components/PageHeader";
import { updateClass } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import type { ClassRow } from "@/lib/classes";

export default async function EditClassPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const { supabase, profile } = await requireUser();

  const { data } = await supabase
    .from("classes")
    .select("id, code, weekdays, start_time, end_time, first_day, last_day")
    .eq("id", id)
    .eq("user_id", profile.id)
    .is("removed_at", null)
    .maybeSingle();
  if (!data) notFound();
  const c = data as ClassRow;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={`Edit ${c.code}`} back={{ href: "/profile/classes", label: "My classes" }} />
      <Notice error={error} />
      <ClassForm action={updateClass} values={c} submitLabel="Save changes" />
    </div>
  );
}
