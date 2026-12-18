import { WEEKDAYS } from "@/lib/status";

export type ClassRow = {
  id: string;
  code: string;
  weekdays: number[];
  start_time: string;
  end_time: string;
  first_day: string;
  last_day: string;
};

export function hhmm(t: string) {
  const [h, m] = t.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")}${suffix}`;
}

export function shortDate(d: string) {
  return new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function schedule(c: ClassRow) {
  return `${c.weekdays.map((d) => WEEKDAYS[d - 1]).join(" ")} · ${hhmm(c.start_time)}–${hhmm(c.end_time)}`;
}
