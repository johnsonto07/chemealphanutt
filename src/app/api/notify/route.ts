import { NextResponse } from "next/server";
import webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatTime } from "@/lib/time";

// Called every minute by pg_cron (see supabase/cron.sql). Sends "starts in
// 10 minutes" reminders for lectures starting 9 to 11 minutes from now, once
// per lecture.
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return NextResponse.json({ error: "VAPID keys not set" }, { status: 500 });
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:noreply@mail.johnsonto.com", pub, priv);

  const admin = createAdminClient();
  const now = Date.now();
  const { data: lectures, error } = await admin
    .from("lectures")
    .select("id, user_id, starts_at, classes(code)")
    .is("cancelled_at", null)
    .is("reminded_at", null)
    .gte("starts_at", new Date(now + 9 * 60_000).toISOString())
    .lte("starts_at", new Date(now + 11 * 60_000).toISOString());
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!lectures?.length) return NextResponse.json({ sent: 0 });

  // Claim the lectures first so an overlapping run can't send twice.
  const { data: claimed } = await admin
    .from("lectures")
    .update({ reminded_at: new Date().toISOString() })
    .in("id", lectures.map((l) => l.id))
    .is("reminded_at", null)
    .select("id");
  const claimedIds = new Set((claimed ?? []).map((c) => c.id));
  const todo = lectures.filter((l) => claimedIds.has(l.id));

  const { data: subs } = await admin
    .from("push_subscriptions")
    .select("endpoint, user_id, p256dh, auth")
    .in("user_id", [...new Set(todo.map((l) => l.user_id))]);

  let sent = 0;
  const gone: string[] = [];
  await Promise.all(
    todo.flatMap((l) => {
      const cls = Array.isArray(l.classes) ? l.classes[0] : l.classes;
      const code = (cls as { code: string } | null)?.code ?? "Your lecture";
      const payload = JSON.stringify({
        title: `${code} starts in 10 minutes`,
        body: `Starts at ${formatTime(l.starts_at)}. Check in once it starts.`,
        tag: `lecture-${l.id}`,
        url: "/checkin",
      });
      return (subs ?? [])
        .filter((s) => s.user_id === l.user_id)
        .map((s) =>
          webpush
            .sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 600 })
            .then(() => {
              sent++;
            })
            .catch((e: { statusCode?: number }) => {
              // 404/410: the browser dropped this subscription.
              if (e.statusCode === 404 || e.statusCode === 410) gone.push(s.endpoint);
            }),
        );
    }),
  );
  if (gone.length) await admin.from("push_subscriptions").delete().in("endpoint", gone);
  return NextResponse.json({ lectures: todo.length, sent, removed: gone.length });
}
