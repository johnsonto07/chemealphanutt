import History from "@/components/History";
import Notice from "@/components/Notice";
import PageHeader from "@/components/PageHeader";
import { requireUser } from "@/lib/auth";

export default async function MyHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const { error, ok } = await searchParams;
  const { supabase, profile } = await requireUser();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="History" back={{ href: "/profile", label: "Profile" }} />
      <Notice error={error} ok={ok} />
      <History supabase={supabase} personId={profile.id} viewerId={profile.id} back="/profile/history" />
    </div>
  );
}
