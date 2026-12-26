"use client";

import { useRef, useState } from "react";
import { importClasses } from "@/app/actions";
import { Calendar, Check, ImageIcon } from "@/components/icons";
import SubmitButton from "@/components/SubmitButton";
import { input, label, primaryButton } from "@/components/ui";
import { classesFromIcs } from "@/lib/import/ics";
import { DAY_CODES, type FoundClass } from "@/lib/import/types";

type Row = FoundClass & { key: number };

const MAX_SIDE = 2000;

// Shrinks a screenshot to at most 2000 px and re-encodes it as JPEG.
async function shrink(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
}

function mostCommon(values: (string | null | undefined)[]) {
  const counts = new Map<string, number>();
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

export default function ImportClasses({
  today,
  firstDay,
  lastDay,
  back,
  done,
  screenshotReady,
}: {
  today: string;
  firstDay: string;
  lastDay: string;
  back: string;
  done?: string;
  screenshotReady: boolean;
}) {
  const [tab, setTab] = useState<"screenshot" | "calendar">(screenshotReady ? "screenshot" : "calendar");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [first, setFirst] = useState(firstDay);
  const [last, setLast] = useState(lastDay);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function show(found: FoundClass[]) {
    setRows(found.map((c, i) => ({ ...c, key: i })));
    // Use the dates from the file when it has them; classes that already
    // started only get their remaining lectures.
    const f = mostCommon(found.map((c) => c.first_day));
    const l = mostCommon(found.map((c) => c.last_day));
    if (f) setFirst(f);
    if (l && l >= today) setLast(l);
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      if (tab === "calendar") {
        const found = classesFromIcs(await file.text(), today);
        if (!found.length) {
          setError("No weekly repeating events from this semester in that file. Check it's your class calendar.");
          return;
        }
        show(found);
      } else {
        const image = await shrink(file);
        const res = await fetch("/api/import-schedule", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image, mediaType: "image/jpeg" }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(data.error ?? "Couldn't read the screenshot. Try again.");
          return;
        }
        show(data.classes as FoundClass[]);
      }
    } catch {
      setError(tab === "calendar" ? "Couldn't read that file." : "Couldn't read that picture.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const update = (key: number, patch: Partial<Row>) =>
    setRows((rs) => rs && rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const picked = rows?.filter((r) => r.include) ?? [];

  if (rows) {
    return (
      <form action={importClasses} className="flex flex-col gap-5">
        <input type="hidden" name="back" value={back} />
        {done && <input type="hidden" name="done" value={done} />}
        <input
          type="hidden"
          name="classes"
          value={JSON.stringify(picked.map(({ code, weekdays, start, end }) => ({ code, weekdays, start, end })))}
        />
        <p className="text-sm text-muted">
          Check each class against your schedule. Untick anything you don&apos;t want counted, like sections you
          don&apos;t go to.
        </p>
        <ul className="flex flex-col gap-3">
          {rows.map((r) => (
            <li
              key={r.key}
              className={`flex flex-col gap-3 rounded-2xl border bg-card p-3 ${r.include ? "border-accent/60" : "border-line opacity-70"}`}
            >
              <div className="flex items-center gap-3">
                <label className="relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
                  <input
                    type="checkbox"
                    checked={r.include}
                    onChange={(e) => update(r.key, { include: e.target.checked })}
                    className="peer absolute inset-0 opacity-0"
                    aria-label={`Add ${r.code}`}
                  />
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-line text-accent-ink peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent">
                    {r.include && <Check className="h-4 w-4" />}
                  </span>
                </label>
                <input
                  value={r.code}
                  maxLength={30}
                  onChange={(e) => update(r.key, { code: e.target.value.toUpperCase() })}
                  aria-label="Class name"
                  className={`${input} h-11 font-bold`}
                />
              </div>
              {r.include && (
                <>
                  <div className="grid grid-cols-7 gap-1" role="group" aria-label={`Days for ${r.code}`}>
                    {DAY_CODES.map((d, i) => {
                      const on = r.weekdays.includes(i + 1);
                      return (
                        <button
                          key={d}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            update(r.key, {
                              weekdays: on ? r.weekdays.filter((x) => x !== i + 1) : [...r.weekdays, i + 1].sort(),
                            })
                          }
                          className={`min-h-11 rounded-full border text-xs font-semibold ${
                            on ? "border-accent bg-accent text-accent-ink" : "border-line bg-background text-muted"
                          }`}
                        >
                          {d}
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1">
                      <span className="text-xs text-muted">Starts</span>
                      <input type="time" value={r.start} onChange={(e) => update(r.key, { start: e.target.value })} className={`${input} h-11`} />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-xs text-muted">Ends</span>
                      <input type="time" value={r.end} onChange={(e) => update(r.key, { end: e.target.value })} className={`${input} h-11`} />
                    </label>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1.5">
            <span className={label}>First day</span>
            <input type="date" name="first_day" value={first} onChange={(e) => setFirst(e.target.value)} className={input} required />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={label}>Last day</span>
            <input type="date" name="last_day" value={last} onChange={(e) => setLast(e.target.value)} className={input} required />
          </label>
        </div>
        <p className="-mt-2 text-xs text-muted">
          Times are Berkeley time. Holidays and spring break are skipped. Only lectures that haven&apos;t started yet are
          added.
        </p>

        <SubmitButton className={primaryButton} pendingText="Adding…">
          {picked.length ? `Add ${picked.length} ${picked.length === 1 ? "class" : "classes"}` : "Tick a class to add"}
        </SubmitButton>
        <button type="button" onClick={() => setRows(null)} className="min-h-11 text-sm text-muted underline underline-offset-4">
          Start over
        </button>
      </form>
    );
  }

  const tabClass = (on: boolean) =>
    `flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold ${
      on ? "bg-accent text-accent-ink" : "text-foreground"
    }`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-1 rounded-xl border border-line bg-card p-1" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "screenshot"} className={tabClass(tab === "screenshot")} onClick={() => { setTab("screenshot"); setError(null); }}>
          <ImageIcon className="h-4 w-4" />
          Screenshot
        </button>
        <button type="button" role="tab" aria-selected={tab === "calendar"} className={tabClass(tab === "calendar")} onClick={() => { setTab("calendar"); setError(null); }}>
          <Calendar className="h-4 w-4" />
          Calendar file
        </button>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-4">
        {tab === "screenshot" ? (
          screenshotReady ? (
            <>
              <h2 className="text-lg font-bold">Upload a screenshot of your schedule</h2>
              <p className="text-sm text-muted">
                A screenshot of your class schedule from CalCentral, a schedule planner or your calendar works. Make
                sure the class names, days and times are visible.
              </p>
              <p className="text-xs text-muted">
                The picture is sent to Anthropic&apos;s Claude to read the classes, and presence doesn&apos;t keep it.
              </p>
            </>
          ) : (
            <>
              <h2 className="text-lg font-bold">Screenshot import is coming soon</h2>
              <p className="text-sm text-muted">Use a calendar file for now, or add classes by hand.</p>
            </>
          )
        ) : (
          <>
            <h2 className="text-lg font-bold">Upload a calendar file (.ics)</h2>
            <p className="text-sm text-muted">
              If your classes are in Google Calendar, Apple Calendar or Outlook, export that calendar as an .ics file.
              In Google Calendar on a computer: Settings, Import &amp; export, Export, then unzip the download.
            </p>
            <p className="text-xs text-muted">The file is read on your phone and never uploaded. Only weekly repeating events show up.</p>
          </>
        )}

        {(tab === "calendar" || screenshotReady) && (
          <>
            <input
              ref={fileRef}
              type="file"
              accept={tab === "calendar" ? ".ics,text/calendar" : "image/*"}
              className="hidden"
              onChange={(e) => onFile(e.target.files?.[0])}
            />
            <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className={primaryButton}>
              {busy ? (tab === "calendar" ? "Reading…" : "Reading your schedule…") : tab === "calendar" ? "Choose file" : "Choose screenshot"}
            </button>
          </>
        )}
        {error && (
          <p role="alert" className="rounded-xl bg-danger/10 p-3 text-sm text-danger">
            {error}
          </p>
        )}
      </div>
      <p className="text-center text-xs text-muted">You&apos;ll check everything before it&apos;s added.</p>
      <span className="sr-only" aria-live="polite">{busy ? "Reading" : ""}</span>
    </div>
  );
}
