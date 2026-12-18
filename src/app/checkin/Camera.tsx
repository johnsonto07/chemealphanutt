"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { primaryButton, secondaryButton } from "@/components/ui";

// Sather Tower. Anything within 1.5 km counts as on campus.
const CAMPUS = { lat: 37.8721, lng: -122.2578 };
const CAMPUS_RADIUS_M = 1500;
const MAX_SIDE = 1600;

function distanceM(lat: number, lng: number) {
  const rad = Math.PI / 180;
  const dLat = (lat - CAMPUS.lat) * rad;
  const dLng = (lng - CAMPUS.lng) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(CAMPUS.lat * rad) * Math.cos(lat * rad) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(a));
}

// true/false when the phone gives a location, null when it doesn't.
// Only the yes/no leaves the phone.
function checkOnCampus(): Promise<boolean | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    const timer = setTimeout(() => resolve(null), 8000);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(timer);
        resolve(distanceM(pos.coords.latitude, pos.coords.longitude) <= CAMPUS_RADIUS_M);
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  });
}

type Phase = "idle" | "starting" | "live" | "selfie" | "preview" | "sending" | "error";

function cameraErrorMessage(e: unknown) {
  const name = e instanceof DOMException ? e.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Camera access is blocked for this site. iPhone: Settings → Apps → Safari → Camera → Allow, or in Safari tap the aA button → Website Settings → Camera → Allow. Android: tap the icon left of the address in Chrome → Permissions → Camera → Allow. Then try again.";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") return "No camera was found on this device.";
  if (name === "NotReadableError" || name === "AbortError") {
    return "The camera is being used by another app. Close other apps using the camera (FaceTime, Instagram, the Camera app) and try again.";
  }
  return `Couldn't open the camera (${name || String(e)}).`;
}

// Copies the current video frame onto a canvas, scaled so the long side is
// at most maxSide. Front-camera frames are mirrored, like a selfie preview.
function grabFrame(video: HTMLVideoElement, maxSide: number, mirror: boolean) {
  const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(video.videoWidth * scale);
  c.height = Math.round(video.videoHeight * scale);
  const ctx = c.getContext("2d")!;
  if (mirror) {
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, 0, 0, c.width, c.height);
  return c;
}

// Back photo full size, selfie in a rounded box in the top-left corner.
function combine(back: HTMLCanvasElement, front: HTMLCanvasElement | null) {
  if (!front) return back;
  const out = document.createElement("canvas");
  out.width = back.width;
  out.height = back.height;
  const ctx = out.getContext("2d")!;
  ctx.drawImage(back, 0, 0);

  const margin = Math.round(out.width * 0.04);
  const w = Math.round(out.width * 0.3);
  const h = Math.round((w * front.height) / front.width);
  const r = Math.round(w * 0.12);
  const border = Math.max(2, Math.round(w * 0.015));

  ctx.save();
  ctx.beginPath();
  roundedRect(ctx, margin - border, margin - border, w + border * 2, h + border * 2, r + border);
  ctx.fillStyle = "#000";
  ctx.fill();
  ctx.beginPath();
  roundedRect(ctx, margin, margin, w, h, r);
  ctx.clip();
  ctx.drawImage(front, margin, margin, w, h);
  ctx.restore();
  return out;
}

// roundRect is missing in browsers from before 2023; plain corners there.
function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function Camera({ lectureId, userId }: { lectureId: string; userId: string }) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const locationRef = useRef<Promise<boolean | null> | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);

  function stop() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  // Opens one camera into the viewfinder and waits until frames arrive.
  async function open(facing: "environment" | "user") {
    stop();
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing } },
        audio: false,
      });
    } catch (e) {
      // Some phones refuse the facing request but allow a plain one.
      if (facing === "user" || (e instanceof DOMException && e.name === "NotAllowedError")) throw e;
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    }
    streamRef.current = stream;
    const video = videoRef.current!;
    video.srcObject = stream;
    await video.play().catch(() => {});
    for (let i = 0; i < 50 && !video.videoWidth; i++) await sleep(50);
  }

  async function start() {
    setError(null);
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto(null);
    setPhase("starting");
    if (!navigator.mediaDevices?.getUserMedia) {
      setPhase("error");
      setError(
        "This browser can't open the camera. If you opened the link inside another app (Instagram, Messages, Gmail), open it in Safari on iPhone or Chrome on Android instead.",
      );
      return;
    }
    try {
      await open("environment");
      setPhase("live");
    } catch (e) {
      setPhase("error");
      setError(cameraErrorMessage(e));
    }
  }

  // The camera opens on a tap: some phones only show the permission prompt
  // after the person presses something.
  useEffect(() => stop, []);

  // Takes the back photo, then switches to the front camera and takes the
  // selfie a moment later. Phones can't stream both cameras to a web page at
  // once, so the two shots are about a second apart.
  async function capture() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const back = grabFrame(video, MAX_SIDE, false);

    // Ask for location after the photo, so it never competes with the
    // camera permission prompt.
    if (!locationRef.current) locationRef.current = checkOnCampus();

    let front: HTMLCanvasElement | null = null;
    const cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
    if (cams.length > 1) {
      setPhase("selfie");
      try {
        await open("user");
        await sleep(700); // let the front camera adjust its exposure
        front = grabFrame(video, MAX_SIDE / 2, true);
      } catch {
        front = null; // no usable front camera: the back photo alone is fine
      }
    }
    stop();

    combine(back, front).toBlob(
      (blob) => {
        if (!blob) return;
        setPhoto({ blob, url: URL.createObjectURL(blob) });
        setPhase("preview");
      },
      "image/jpeg",
      0.7,
    );
  }

  async function send() {
    if (!photo) return;
    setPhase("sending");
    setError(null);
    try {
      const onCampus = await (locationRef.current ?? Promise.resolve(null));
      const path = `${userId}/${lectureId}/${crypto.randomUUID()}.jpg`;
      const supabase = createClient();
      const { error: upErr } = await supabase.storage
        .from("checkins")
        .upload(path, photo.blob, { contentType: "image/jpeg" });
      if (upErr) throw new Error(`Upload failed: ${upErr.message}`);

      const res = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lectureId, path, onCampus }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Check-in failed");

      stop();
      router.push("/?ok=Checked+in.");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Check-in failed");
      setPhase("preview");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="relative h-[48svh] w-full overflow-hidden rounded-xl bg-black">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`h-full w-full object-cover ${photo ? "hidden" : ""} ${phase === "selfie" ? "-scale-x-100" : ""}`}
        />
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo.url} alt="Your check-in photo" className="h-full w-full object-contain" />
        )}
        {phase === "idle" && (
          <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-white/70">
            Camera is off
          </p>
        )}
        {phase === "selfie" && (
          <p className="absolute inset-x-0 top-4 text-center text-lg font-semibold text-white drop-shadow">
            Now your face...
          </p>
        )}
        {phase === "starting" && (
          <p className="absolute inset-0 flex items-center justify-center text-white/70">
            Opening camera...
          </p>
        )}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {phase === "idle" && (
        <button onClick={start} className={primaryButton}>
          Open camera
        </button>
      )}
      {(phase === "live" || phase === "selfie") && (
        <button onClick={capture} disabled={phase === "selfie"} className={primaryButton}>
          Take photo
        </button>
      )}
      {(phase === "preview" || phase === "sending") && (
        <div className="flex gap-2">
          <button onClick={start} disabled={phase === "sending"} className={`${secondaryButton} flex-1 py-4`}>
            Retake
          </button>
          <button onClick={send} disabled={phase === "sending"} className={`${primaryButton} flex-[2]`}>
            {phase === "sending" ? "Checking in..." : "Check in"}
          </button>
        </div>
      )}
      {phase === "error" && (
        <button onClick={start} className={primaryButton}>
          Try again
        </button>
      )}
      <p className="text-xs opacity-60">
        Point the back camera at the lecture and tap Take photo. The front camera then takes a
        selfie, and both go into one picture. Your location is only used to check whether you
        are near campus. Photos are deleted after 48 hours.
      </p>
    </div>
  );
}
