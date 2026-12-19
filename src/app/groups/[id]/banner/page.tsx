import Link from "next/link";
import BannerPicker from "@/components/BannerPicker";
import Notice from "@/components/Notice";
import PageHeader from "@/components/PageHeader";
import SubmitButton from "@/components/SubmitButton";
import { primaryButton } from "@/components/ui";
import { updateGroup } from "@/app/actions";
import { requireOwnGroup } from "@/lib/ownGroup";

export default async function BannerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const group = await requireOwnGroup(id);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Choose a banner" back={{ href: `/groups/${id}/edit`, label: "Edit group" }} />
      <Notice error={error} />
      <form action={updateGroup} className="flex flex-col gap-6">
        <input type="hidden" name="group_id" value={id} />
        <input type="hidden" name="back" value={`/groups/${id}/banner`} />
        <BannerPicker
          initial={group.banner}
          preview={{ name: group.name, members: group.members, faces: group.faces }}
        />
        <div className="flex flex-col items-center gap-2">
          <SubmitButton className={primaryButton} pendingText="Saving…">
            Save banner
          </SubmitButton>
          <Link href={`/groups/${id}/edit`} className="flex min-h-11 items-center text-sm text-muted underline underline-offset-4">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
