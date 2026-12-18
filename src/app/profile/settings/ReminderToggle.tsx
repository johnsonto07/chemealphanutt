"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type State = "loading" | "unsupported" | "needs-install" | "blocked" | "off" | "on" | "busy";

function urlBase64ToUint8Array(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function isIos() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

// Turns "your lecture starts in 10 minutes" notifications on or off for this
// device. Each phone or browser subscribes separately.
export default function ReminderToggle({ userId }: { userId: string }) {
  const [state, setState] = useState<State>("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        return setState(isIos() && !isStandalone() ? "needs-install" : "unsupported");
      }
      if (Notification.permission === "denied") return setState("blocked");
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);

  async function turnOn() {
    setError(null);
    setState("busy");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return setState(permission === "denied" ? "blocked" : "off");
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
      });
      const json = sub.toJSON();
      const { error: dbErr } = await createClient()
        .from("push_subscriptions")
        .upsert({ endpoint: sub.endpoint, user_id: userId, p256dh: json.keys?.p256dh, auth: json.keys?.auth });
      if (dbErr) {
        await sub.unsubscribe();
        throw new Error(dbErr.message);
      }
      setState("on");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't turn on notifications.");
      setState("off");
    }
  }

  async function turnOff() {
    setError(null);
    setState("busy");
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await createClient().from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
        await sub.unsubscribe();
      }
      setState("off");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't turn off notifications.");
      setState("on");
    }
  }

  const on = state === "on";
  const usable = state === "on" || state === "off";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="font-medium">Lecture reminders</p>
          <p className="text-sm text-muted">&ldquo;Your lecture starts in 10 minutes&rdquo;</p>
        </div>
        <button
          role="switch"
          aria-checked={on}
          aria-label="Lecture reminders"
          disabled={!usable}
          onClick={on ? turnOff : turnOn}
          className={`relative h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-40 ${on ? "bg-green-500" : "bg-line"}`}
        >
          <span
            className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${on ? "left-7" : "left-1"}`}
          />
        </button>
      </div>
      {state === "needs-install" && (
        <p className="text-sm text-muted">
          On iPhone, add presence to your home screen first: tap Share, then Add to Home Screen.
          Open it from there and turn this on.
        </p>
      )}
      {state === "unsupported" && <p className="text-sm text-muted">This browser can&apos;t show notifications.</p>}
      {state === "blocked" && (
        <p className="text-sm text-muted">
          Notifications are blocked for this site. Allow them in your browser or phone settings, then reload.
        </p>
      )}
      {error && <p className="text-sm text-red-300">{error}</p>}
      <p className="text-xs text-muted">
        This setting is for this device only. On iPhone it only works after you add the app to your home screen.
      </p>
    </div>
  );
}
