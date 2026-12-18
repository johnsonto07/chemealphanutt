import PageHeader from "@/components/PageHeader";
import { card } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import ReminderToggle from "./ReminderToggle";

export default async function SettingsPage() {
  const { profile } = await requireUser();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Settings" back={{ href: "/profile", label: "Profile" }} />
      <section className={card}>
        <ReminderToggle userId={profile.id} />
      </section>
    </div>
  );
}
