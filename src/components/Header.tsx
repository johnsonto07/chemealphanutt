import type { Profile } from "@/lib/auth";
import TabBar from "./TabBar";

export default function Header({ profile }: { profile: Profile }) {
  return (
    <>
      <header className="flex items-center justify-between text-sm">
        <span className="opacity-70">{profile.display_name}</span>
        <form action="/auth/signout" method="post">
          <button className="opacity-70 underline">Sign out</button>
        </form>
      </header>
      <TabBar isAdmin={profile.is_admin} />
    </>
  );
}
