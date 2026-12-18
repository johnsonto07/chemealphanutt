import PageHeader from "@/components/PageHeader";
import { card } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import ReminderToggle from "./ReminderToggle";

export default async function SettingsPage() {
  const { profile } = await requireUser();
  // Reminders need push keys on the server; without them the toggle is hidden.
  const remindersReady = !!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && !!process.env.VAPID_PRIVATE_KEY;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Settings" back={{ href: "/profile", label: "Profile" }} />
      <section className={card}>
        {remindersReady ? (
          <ReminderToggle userId={profile.id} />
        ) : (
          <div>
            <p className="font-medium">Lecture reminders</p>
            <p className="text-sm text-muted">Coming later.</p>
          </div>
        )}
      </section>
    </div>
  );
}
