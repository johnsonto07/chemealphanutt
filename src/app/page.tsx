import Header from "@/components/Header";
import { requireUser } from "@/lib/auth";

export default async function HomePage() {
  const { profile } = await requireUser();

  return (
    <div className="flex flex-col gap-6">
      <Header profile={profile} />
      <h1 className="text-2xl font-bold">Hi, @{profile.username}</h1>
      <p className="opacity-70">Classes, groups, and check-ins are coming next.</p>
    </div>
  );
}
