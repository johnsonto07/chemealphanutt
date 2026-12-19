"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Share } from "@/components/icons";
import { secondaryButton } from "@/components/ui";

// Group code with Share (where the phone supports it) and Copy link.
export default function InviteLink({ code, url, groupName }: { code: string; url: string; groupName: string }) {
  const [copied, setCopied] = useState(false);
  // Decided after mount so the server and browser render the same HTML.
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare("share" in navigator), []);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="mr-auto leading-tight">
        <p className="text-xs text-muted">Group code</p>
        <p className="font-mono text-3xl font-bold tracking-[0.2em]" data-invite-code>
          {code}
        </p>
      </div>
      <div className="flex gap-2">
        {canShare && (
          <button
            type="button"
            className={secondaryButton}
            onClick={() =>
              navigator.share({ title: groupName, text: `Join ${groupName} on presence`, url }).catch(() => {})
            }
          >
            <Share className="h-4 w-4" />
            Share
          </button>
        )}
        <button
          type="button"
          className={secondaryButton}
          aria-label={copied ? "Link copied" : "Copy invite link"}
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="w-full break-all text-xs text-muted">{url}</p>
    </div>
  );
}
