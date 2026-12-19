"use client";

import { useState } from "react";
import type { Face } from "@/components/AvatarStack";
import GroupCover, { BannerImage } from "@/components/GroupCover";
import { Check } from "@/components/icons";
import { BANNERS, DEFAULT_BANNER, isBanner } from "@/lib/banners";

// The six campus banners as a radio group (field name "banner"). With
// `preview`, a live cover above the grid shows the group with the choice.
export default function BannerPicker({
  initial,
  preview,
}: {
  initial?: string | null;
  preview?: { name: string; members: number; faces: Face[] };
}) {
  const [picked, setPicked] = useState<string>(isBanner(initial) ? initial : DEFAULT_BANNER);

  return (
    <div className="flex flex-col gap-4">
      {preview && <GroupCover banner={picked} name={preview.name} members={preview.members} faces={preview.faces} eager />}
      <fieldset className="grid grid-cols-2 gap-x-3 gap-y-3">
        <legend className="sr-only">Banner</legend>
        {BANNERS.map((b) => {
          const on = picked === b.id;
          return (
            <label key={b.id} className="group flex cursor-pointer flex-col gap-1.5">
              <input
                type="radio"
                name="banner"
                value={b.id}
                checked={on}
                onChange={() => setPicked(b.id)}
                className="peer sr-only"
              />
              <span
                className={`relative block aspect-[704/289] overflow-hidden rounded-xl border-2 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent ${
                  on ? "border-accent" : "border-transparent"
                }`}
              >
                <BannerImage banner={b.id} />
                {on && (
                  <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-accent text-accent-ink">
                    <Check className="h-4 w-4" />
                  </span>
                )}
              </span>
              <span className={`text-sm ${on ? "font-semibold text-foreground" : "text-muted"}`}>{b.label}</span>
            </label>
          );
        })}
      </fieldset>
    </div>
  );
}
