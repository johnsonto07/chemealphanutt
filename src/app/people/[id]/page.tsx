import { notFound, redirect } from "next/navigation";
import Avatar from "@/components/Avatar";
import FriendButton from "@/components/FriendButton";
import History from "@/components/History";
import Notice from "@/components/Notice";
import PageHeader from "@/components/PageHeader";
import { requireUser } from "@/lib/auth";
import { avatarUrls } from "@/lib/avatars";
import { friendStates } from "@/lib/friends";

export default async function PersonPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const { id } = await params;
  const { error, ok } = await searchParams;
  const { supabase, profile } = await requireUser();
  if (id === profile.id) redirect("/profile");

  const { data: person } = await supabase.from("profiles").select("id, username, avatar_path").eq("id", id).maybeSingle();
  if (!person) notFound();
  const [urls, states] = await Promise.all([avatarUrls(supabase, [person.avatar_path]), friendStates(supabase, profile.id)]);
  const back = `/people/${id}`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <Avatar url={person.avatar_path ? urls.get(person.avatar_path) : null} username={person.username} size={40} />
            @{person.username}
          </span>
        }
        back={{ href: "/", label: "Home" }}
        right={<FriendButton userId={id} username={person.username} state={states.get(id)} back={back} />}
      />
      <Notice error={error} ok={ok} />
      <History supabase={supabase} personId={id} viewerId={profile.id} back={back} />
    </div>
  );
}
