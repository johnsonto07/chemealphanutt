// A class found by an importer, before the person reviews it.
export type FoundClass = {
  code: string;
  weekdays: number[]; // 1 = Monday ... 7 = Sunday
  start: string; // "HH:MM", Berkeley time
  end: string;
  kind: "lecture" | "discussion" | "lab" | "other";
  include: boolean; // ticked in the review list by default
  first_day?: string | null; // "YYYY-MM-DD"
  last_day?: string | null;
};

export const DAY_CODES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
export const isHHMM = (s: string) => HHMM.test(s);
export const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);

// Looks like a course: "CHEM 1A", "COMPSCI 61B", "L&S C70V", "MATH H54".
export function looksLikeCourse(s: string) {
  return /^[A-Z][A-Z&. ]{0,14}\s?[A-Z]?\d{1,3}[A-Z]{0,3}\b/i.test(s.trim());
}

export function kindOf(s: string): FoundClass["kind"] {
  if (/\b(DIS|DISC|discussion|section)\b/i.test(s)) return "discussion";
  if (/\b(LAB|laboratory)\b/i.test(s)) return "lab";
  if (/\b(LEC|lecture)\b/i.test(s) || looksLikeCourse(s)) return "lecture";
  return "other";
}

// "CHEM 1A LEC 001" -> "CHEM 1A" (keeps DIS/LAB so they stay distinct).
export function cleanCode(s: string) {
  return s
    .replace(/\s+/g, " ")
    .replace(/\b(LEC|lecture)\b\s*\d*/i, "")
    .trim()
    .replace(/[\s,;:|·–-]+$/, "")
    .slice(0, 30)
    .toUpperCase();
}

// Same code, days and times: keep one.
export function dedupe(list: FoundClass[]) {
  const seen = new Set<string>();
  return list.filter((c) => {
    const k = `${c.code}|${c.weekdays.join(",")}|${c.start}|${c.end}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
