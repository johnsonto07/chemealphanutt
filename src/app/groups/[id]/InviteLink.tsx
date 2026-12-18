"use client";

import { useEffect, useState } from "react";
import { secondaryButton } from "@/components/ui";

export default function InviteLink({ url, groupName }: { url: string; groupName: string }) {
  const [copied, setCopied] = useState(false);
  // Decided after mount so the server and browser render the same HTML.
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare("share" in navigator), []);

  return (
    <div className="flex flex-col gap-2">
      <code className="break-all rounded-lg bg-background border border-line p-3 text-sm">{url}</code>
      <div className="flex gap-2">
        {canShare && (
          <button
            className={`${secondaryButton} flex-1`}
            onClick={() =>
              navigator.share({ title: groupName, text: `Join ${groupName} on presence`, url }).catch(() => {})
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
