"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { input, primaryButton, secondaryButton } from "@/components/ui";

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

type Phase = "idle" | "starting" | "live" | "selfie" | "preview" | "caption" | "sending" | "error";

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

export type Corner = "tl" | "tr" | "bl" | "br";

// The big photo fills the picture; the small one sits in a rounded box in
// the chosen corner.
function combine(big: HTMLCanvasElement, small: HTMLCanvasElement | null, corner: Corner) {
  if (!small) return big;
  const out = document.createElement("canvas");
  out.width = big.width;
  out.height = big.height;
  const ctx = out.getContext("2d")!;
  ctx.drawImage(big, 0, 0);

  const margin = Math.round(out.width * 0.04);
  const w = Math.round(out.width * 0.3);
  const h = Math.round((w * small.height) / small.width);
  const r = Math.round(w * 0.12);
  const border = Math.max(2, Math.round(w * 0.015));
  const x = corner.endsWith("l") ? margin : out.width - margin - w;
  const y = corner.startsWith("t") ? margin : out.height - margin - h;

  ctx.save();
  ctx.beginPath();
  roundedRect(ctx, x - border, y - border, w + border * 2, h + border * 2, r + border);
  ctx.fillStyle = "#000";
  ctx.fill();
  ctx.beginPath();
  roundedRect(ctx, x, y, w, h, r);
  ctx.clip();
  ctx.drawImage(small, x, y, w, h);
  ctx.restore();
  return out;
}

// roundRect is missing in browsers from before 2023; plain corners there.
function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Shots = { back: HTMLCanvasElement; front: HTMLCanvasElement | null; backUrl: string; frontUrl: string | null };

const INSET_POS: Record<Corner, string> = {
  tl: "left-3 top-3",
  tr: "right-3 top-3",
  bl: "left-3 bottom-3",
  br: "right-3 bottom-3",
};

export default function Camera({
  lectureId,
  userId,
  defaultCaption,
}: {
  lectureId: string;
  userId: string;
  defaultCaption: string;
}) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const locationRef = useRef<Promise<boolean | null> | null>(null);
  const dragRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [shots, setShots] = useState<Shots | null>(null);
  const [frontBig, setFrontBig] = useState(false);
  const [corner, setCorner] = useState<Corner>("tl");
  const [drag, setDrag] = useState<{ dx: number; dy: number } | null>(null);
  const [caption, setCaption] = useState(defaultCaption);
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

  function clearShots() {
    if (shots) {
      URL.revokeObjectURL(shots.backUrl);
      if (shots.frontUrl) URL.revokeObjectURL(shots.frontUrl);
    }
    if (photo) URL.revokeObjectURL(photo.url);
    setShots(null);
    setPhoto(null);
  }

  async function start() {
    setError(null);
    clearShots();
    setFrontBig(false);
    setCorner("tl");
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

  useEffect(() => stop, []);

  const toUrl = (c: HTMLCanvasElement) =>
    new Promise<string>((resolve) => c.toBlob((b) => resolve(URL.createObjectURL(b!)), "image/jpeg", 0.8));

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
        front = grabFrame(video, MAX_SIDE, true);
      } catch {
        front = null; // no usable front camera: the back photo alone is fine
      }
    }
    stop();
    setShots({ back, front, backUrl: await toUrl(back), frontUrl: front ? await toUrl(front) : null });
    setPhase("preview");
  }

  // Drag the small photo anywhere; on release it snaps to the nearest corner.
  // A tap without moving swaps the two photos.
  function onPointerDown(e: React.PointerEvent) {
    (e.target as Element).setPointerCapture(e.pointerId);
    dragRef.current = { x: e.clientX, y: e.clientY, moved: false };
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 6) d.moved = true;
    if (d.moved) setDrag({ dx, dy });
  }
  function onPointerUp(e: React.PointerEvent) {
    const d = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    if (!d) return;
    if (!d.moved) return setFrontBig((v) => !v);
    const box = frameRef.current?.getBoundingClientRect();
    if (!box) return;
    const left = e.clientX < box.left + box.width / 2;
    const top = e.clientY < box.top + box.height / 2;
    setCorner(`${top ? "t" : "b"}${left ? "l" : "r"}` as Corner);
  }

  function usePhoto() {
    if (!shots) return;
    const big = frontBig && shots.front ? shots.front : shots.back;
    const small = shots.front ? (frontBig ? shots.back : shots.front) : null;
    combine(big, small, corner).toBlob(
      (blob) => {
        if (!blob) return;
        if (photo) URL.revokeObjectURL(photo.url);
        setPhoto({ blob, url: URL.createObjectURL(blob) });
        setPhase("caption");
      },
      "image/jpeg",
      0.7,
    );
  }

  async function post() {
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
        body: JSON.stringify({ lectureId, path, onCampus, caption }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Check-in failed");

      stop();
      router.replace("/checkin?posted=1");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Check-in failed");
      setPhase("caption");
    }
  }

  const bigUrl = shots ? (frontBig && shots.frontUrl ? shots.frontUrl : shots.backUrl) : null;
  const smallUrl = shots?.frontUrl ? (frontBig ? shots.backUrl : shots.frontUrl) : null;
  const showVideo = phase === "starting" || phase === "live" || phase === "selfie";

  if (phase === "idle") {
    return (
      <button
        onClick={start}
        aria-label="Open camera"
        className="mx-auto flex h-40 w-40 items-center justify-center rounded-full bg-accent text-accent-ink shadow-[0_0_0_10px_rgba(246,190,84,0.12)]"
      >
        <svg viewBox="0 0 24 24" className="h-16 w-16" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h2.3l1.4-2h7.6l1.4 2h2.3A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" />
          <circle cx="12" cy="13" r="3.5" />
        </svg>
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div ref={frameRef} className="relative aspect-[3/4] w-full touch-none overflow-hidden rounded-2xl bg-card">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`h-full w-full object-cover ${showVideo ? "" : "hidden"} ${phase === "selfie" ? "-scale-x-100" : ""}`}
        />
        {phase === "preview" && bigUrl && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={bigUrl} alt="Your photo" className="h-full w-full object-cover" />
            {smallUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={smallUrl}
                alt="Small photo. Tap to swap, drag to move."
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={() => {
                  dragRef.current = null;
                  setDrag(null);
                }}
                draggable={false}
                style={drag ? { transform: `translate(${drag.dx}px, ${drag.dy}px)` } : undefined}
                className={`absolute w-[30%] cursor-grab rounded-xl border-2 border-black object-cover ${INSET_POS[corner]}`}
              />
            )}
          </>
        )}
        {(phase === "caption" || phase === "sending") && photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo.url} alt="Your check-in photo" className="h-full w-full object-cover" />
        )}
        {phase === "selfie" && (
          <p className="absolute inset-x-0 top-4 text-center text-lg font-semibold text-white drop-shadow">
            Now your face...
          </p>
        )}
        {phase === "starting" && (
          <p className="absolute inset-0 flex items-center justify-center text-muted">Opening camera...</p>
        )}
        {phase === "error" && (
          <p className="absolute inset-0 flex items-center justify-center text-muted">Camera is off</p>
        )}
      </div>

      {error && (
        <p className="text-sm text-danger" data-notice="error">
          {error}
        </p>
      )}

      {(phase === "live" || phase === "selfie") && (
        <button
          onClick={capture}
          disabled={phase === "selfie"}
          aria-label="Take photo"
          className="mx-auto h-20 w-20 rounded-full border-4 border-foreground bg-accent disabled:opacity-50"
        />
      )}

      {phase === "preview" && (
        <>
          {smallUrl && (
            <div className="flex items-center justify-between text-sm text-muted">
              <span>Tap the small photo to swap. Drag it to any corner.</span>
              <button onClick={() => setFrontBig((v) => !v)} className={secondaryButton}>
                Swap
              </button>
            </div>
          )}
          <div className="flex gap-2">
            <button onClick={start} className={`${secondaryButton} flex-1 py-4`}>
              Retake
            </button>
            <button onClick={usePhoto} className={`${primaryButton} flex-[2]`}>
              Use photo
            </button>
          </div>
        </>
      )}

      {(phase === "caption" || phase === "sending") && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            post();
          }}
          className="flex flex-col gap-3"
        >
          <label className="flex flex-col gap-1">
            <span className="text-sm text-muted">Caption</span>
            <input
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              maxLength={100}
              className={input}
            />
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPhase("preview")}
              disabled={phase === "sending"}
              className={`${secondaryButton} flex-1 py-4`}
            >
              Back
            </button>
            <button type="submit" disabled={phase === "sending"} className={`${primaryButton} flex-[2]`}>
              {phase === "sending" ? "Posting..." : "Post"}
            </button>
          </div>
        </form>
      )}

      {phase === "error" && (
        <button onClick={start} className={primaryButton}>
          Try again
        </button>
      )}
      {(phase === "live" || phase === "starting") && (
        <p className="text-center text-xs text-muted">
          Back camera first, then your face. Your location is only used to check whether you are
          near campus.
        </p>
      )}
    </div>
  );
}
