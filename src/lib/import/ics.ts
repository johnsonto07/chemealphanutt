import { cleanCode, dedupe, kindOf, looksLikeCourse, type FoundClass } from "./types";

const TZ = "America/Los_Angeles";
const BYDAY: Record<string, number> = { MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6, SU: 7 };

type Prop = { value: string; params: Record<string, string> };
type Wall = { date: string; time: string; weekday: number }; // Berkeley wall clock

function unfold(text: string) {
  return text.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "").split("\n");
}

function parseLine(line: string): [string, Prop] | null {
  const colon = line.indexOf(":");
  if (colon < 0) return null;
  const [name, ...rest] = line.slice(0, colon).split(";");
  const params: Record<string, string> = {};
  for (const p of rest) {
    const eq = p.indexOf("=");
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, "");
  }
  return [name.toUpperCase(), { value: line.slice(colon + 1), params }];
}

function unescape(s: string) {
  return s.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();
}

// Wall-clock parts of an instant in a time zone.
function partsIn(ms: number, tz: string) {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  });
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  const wd = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(p.weekday) + 1;
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, weekday: wd };
}

// The instant when the wall clock in `tz` shows the given time.
function zonedToMs(y: number, mo: number, d: number, h: number, mi: number, tz: string) {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  let ms = guess;
  for (let i = 0; i < 2; i++) {
    const p = partsIn(ms, tz);
    const [py, pm, pd] = p.date.split("-").map(Number);
    const [ph, pmin] = p.time.split(":").map(Number);
    ms += guess - Date.UTC(py, pm - 1, pd, ph, pmin);
  }
  return ms;
}

function validZone(tz: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

// DTSTART/DTEND/UNTIL -> Berkeley wall clock. Null for all-day values.
function toWall(p: Prop | undefined): Wall | null {
  if (!p || p.params.VALUE === "DATE") return null;
  const m = p.value.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1, 6).map(Number);
  let ms: number;
  if (m[7]) ms = Date.UTC(y, mo - 1, d, h, mi);
  else {
    const tz = p.params.TZID && validZone(p.params.TZID) ? p.params.TZID : TZ; // floating = Berkeley
    ms = zonedToMs(y, mo, d, h, mi, tz);
  }
  return partsIn(ms, TZ);
}

function untilDate(v: string): string | null {
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  if (!m[4]) return `${m[1]}-${m[2]}-${m[3]}`;
  return toWall({ value: v, params: {} })?.date ?? null;
}

function addDays(date: string, n: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Weekly repeating, timed events from an .ics file, as classes. Events that
// ended before `today` are left out, so last semester doesn't show up.
export function classesFromIcs(text: string, today: string): FoundClass[] {
  const out: FoundClass[] = [];
  let ev: Record<string, Prop> | null = null;
  for (const line of unfold(text)) {
    if (line === "BEGIN:VEVENT") ev = {};
    else if (line === "END:VEVENT") {
      if (ev) {
        const c = fromEvent(ev, today);
        if (c) out.push(c);
      }
      ev = null;
    } else if (ev) {
      const parsed = parseLine(line);
      if (parsed && !(parsed[0] in ev)) ev[parsed[0]] = parsed[1];
    }
  }
  return dedupe(out)
    .sort((a, b) => Number(b.include) - Number(a.include) || a.code.localeCompare(b.code))
    .slice(0, 40);
}

function fromEvent(ev: Record<string, Prop>, today: string): FoundClass | null {
  if (ev["RECURRENCE-ID"] || ev.STATUS?.value === "CANCELLED" || !ev.RRULE) return null;
  const rule = Object.fromEntries(ev.RRULE.value.split(";").map((kv) => kv.split("=") as [string, string]));
  if (rule.FREQ !== "WEEKLY" || (rule.INTERVAL && rule.INTERVAL !== "1")) return null;

  const start = toWall(ev.DTSTART);
  const end = toWall(ev.DTEND);
  if (!start || !end || end.time <= start.time) return null;

  // The source zone can put the event on a different Berkeley day.
  const srcDay = (() => {
    const m = ev.DTSTART.value.match(/^(\d{4})(\d{2})(\d{2})/);
    return m ? ((new Date(`${m[1]}-${m[2]}-${m[3]}T12:00:00Z`).getUTCDay() + 6) % 7) + 1 : start.weekday;
  })();
  const shift = start.weekday - srcDay;
  const days = (rule.BYDAY ? rule.BYDAY.split(",") : [])
    .map((d: string) => BYDAY[d.replace(/^[+-]?\d+/, "")])
    .filter(Boolean)
    .map((d: number) => ((d - 1 + shift + 7) % 7) + 1);
  const weekdays = [...new Set(days.length ? days : [start.weekday])].sort();

  let last: string | null = rule.UNTIL ? untilDate(rule.UNTIL) : null;
  if (!last && rule.COUNT) {
    let n = Number(rule.COUNT);
    let d = start.date;
    for (let i = 0; i < 400 && n > 0; i++, d = addDays(d, 1)) {
      const wd = ((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;
      if (weekdays.includes(wd)) {
        n--;
        if (n === 0) last = d;
      }
    }
  }
  if (last && last < today) return null;

  const summary = unescape(ev.SUMMARY?.value ?? "");
  if (!summary) return null;
  const kind = kindOf(summary);
  return {
    code: cleanCode(summary),
    weekdays,
    start: start.time,
    end: end.time,
    kind,
    include: kind === "lecture" && looksLikeCourse(summary),
    first_day: start.date,
    last_day: last,
  };
}
