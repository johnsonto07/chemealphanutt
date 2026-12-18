"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { createClient } from "@/lib/supabase/client";

const SIZE = 512;

// Crops the chosen picture to a centered square, shrinks it to 512 px and
// saves it as the profile photo.
async function toSquareJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  canvas
    .getContext("2d")!
    .drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't read that picture"))), "image/jpeg", 0.85),
  );
}

export default function AvatarUpload({
  userId,
  username,
  url,
  currentPath,
}: {
  userId: string;
  username: string;
  url: string | null;
  currentPath: string | null;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const blob = await toSquareJpeg(file);
      const supabase = createClient();
      // A new file name each time, so phones don't show a cached old photo.
      const path = `${userId}/${Date.now()}.jpg`;
      const { error: upErr } = await supabase.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg" });
      if (upErr) throw new Error(upErr.message);
      const { error: setErr } = await supabase.rpc("set_avatar", { p_path: path });
      if (setErr) throw new Error(setErr.message);
      if (currentPath) await supabase.storage.from("avatars").remove([currentPath]);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={busy}
        className="relative rounded-full"
        aria-label="Change profile photo"
      >
        <Avatar url={url} username={username} size={88} />
        <span className="absolute -right-1 bottom-0 rounded-full border border-line bg-card px-2 py-0.5 text-xs">
          {busy ? "..." : "Edit"}
        </span>
      </button>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      {error && <p className="text-sm text-red-300">{error}</p>}
    </div>
  );
}
