import Link from "next/link";
import GroupForms from "@/components/GroupForms";
import Notice from "@/components/Notice";
import { requireUser } from "@/lib/auth";

// Sign-up step 2 of 2: join or make a group, or skip.
export default async function WelcomeGroupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  await requireUser();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-muted">Step 2 of 2</p>
        <h1 className="text-2xl font-bold">Join or make a group</h1>
        <p className="text-sm text-muted">Groups compete on attendance each week.</p>
      </div>
      <Notice error={error} />
      <GroupForms back="/welcome/group" done="/" />
      <Link href="/" className="py-3 text-center text-muted underline">
        Skip
      </Link>
    </div>
  );
}
