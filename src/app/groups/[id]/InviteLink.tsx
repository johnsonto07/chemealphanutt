"use client";

import { useState } from "react";
import { secondaryButton } from "@/components/ui";

export default function InviteLink({ url, groupName }: { url: string; groupName: string }) {
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  return (
    <div className="flex flex-col gap-2">
      <code className="break-all rounded-lg bg-neutral-500/10 p-3 text-sm">{url}</code>
      <div className="flex gap-2">
        {canShare && (
          <button
            className={`${secondaryButton} flex-1`}
            onClick={() =>
              navigator.share({ title: groupName, text: `Join ${groupName} on Attendance`, url }).catch(() => {})
            }
          >
            Share
          </button>
        )}
        <button
          className={`${secondaryButton} flex-1`}
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
    </div>
  );
}
