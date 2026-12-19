import PageHeader from "@/components/PageHeader";
import { card } from "@/components/ui";
import { SCENES } from "@/lib/banners";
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
            <p className="text-lg font-bold">Lecture reminders</p>
            <p className="text-sm text-muted">Coming later.</p>
          </div>
        )}
      </section>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={SCENES.settings}
        alt=""
        width={768}
        height={512}
        decoding="async"
        loading="lazy"
        className="mt-6 aspect-[3/2] w-full rounded-2xl object-cover opacity-90"
      />
    </div>
  );
}
