"use client";

import { useRef, useState } from "react";
import { input } from "@/components/ui";
import { parseQuick } from "@/lib/import/quick";

// Type "CHEM 1A MWF 9-10" and the class form below fills itself in.
export default function QuickFill() {
  const ref = useRef<HTMLInputElement>(null);
  const [hint, setHint] = useState<string | null>(null);

  function fill(text: string) {
    const form = ref.current?.form;
    if (!form || !text.trim()) {
      setHint(null);
      return;
    }
    const q = parseQuick(text);
    const set = (name: string, value: string) => {
      const el = form.elements.namedItem(name);
      if (el instanceof HTMLInputElement) el.value = value;
    };
    if (q.code) set("code", q.code);
    if (q.start) set("start", q.start);
    if (q.end) set("end", q.end);
    if (q.weekdays) {
      form.querySelectorAll<HTMLInputElement>('input[name="weekdays"]').forEach((box) => {
        box.checked = q.weekdays!.includes(Number(box.value));
      });
    }
    const missing = [!q.code && "name", !q.weekdays && "days", !q.start && "times"].filter(Boolean);
    setHint(missing.length ? `Couldn't read the ${missing.join(" or ")}. Fill ${missing.length > 1 ? "them" : "it"} in below.` : "Filled in below. Check it, then add.");
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="quick" className="text-sm font-medium text-muted">
        Quick fill
      </label>
      <input
        id="quick"
        ref={ref}
        placeholder="e.g. CHEM 1A MWF 9-10"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        className={input}
        onChange={(e) => fill(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
      />
      <p className="text-xs text-muted" aria-live="polite">
        {hint ?? "Name, days and time in one line. “9-10” means 9:10–10:00 (Berkeley time)."}
      </p>
    </div>
  );
}
