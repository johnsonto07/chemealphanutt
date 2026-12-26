// Quick entry for the class form: "CHEM 1A MWF 9-10", "MATH 53 TuTh 12:30-2",
// "CS 61B M W 2pm-3pm". Returns whatever it could read; the form shows it.
export type Quick = { code?: string; weekdays?: number[]; start?: string; end?: string };

const DAY_TOKENS: [RegExp, number][] = [
  [/^(mon|mo|m)/i, 1],
  [/^(tues|tue|tu)/i, 2],
  [/^(wed|we|w)/i, 3],
  [/^(thurs|thur|thu|th|r)/i, 4],
  [/^(fri|fr|f)/i, 5],
  [/^(sat|sa)/i, 6],
  [/^(sun|su)/i, 7],
];

// "MWF", "TuTh", "TTh", "M W F" -> [1,3,5]
function days(token: string): number[] | null {
  let rest = token.replace(/[,/]/g, "");
  if (/^tth$/i.test(rest)) return [2, 4];
  const out: number[] = [];
  while (rest) {
    // Single "T" means Tuesday unless followed by "h".
    if (/^t(?!h|u)/i.test(rest)) {
      out.push(2);
      rest = rest.slice(1);
      continue;
    }
    const hit = DAY_TOKENS.find(([re]) => re.test(rest));
    if (!hit) return null;
    out.push(hit[1]);
    rest = rest.replace(hit[0], "");
  }
  return out.length ? [...new Set(out)].sort() : null;
}

function to24(h: number, m: number, ap: string | undefined, guessPm: boolean) {
  if (ap) {
    const pm = /p/i.test(ap);
    if (h === 12) h = pm ? 12 : 0;
    else if (pm) h += 12;
  } else if (guessPm && h >= 1 && h <= 7) h += 12; // "2-3" means afternoon
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function parseQuick(input: string): Quick {
  const out: Quick = {};
  let text = ` ${input.trim()} `;

  const t = text.match(/\s(\d{1,2})(?::(\d{2}))?\s*(a|am|p|pm)?\s*[-–to]+\s*(\d{1,2})(?::(\d{2}))?\s*(a|am|p|pm)?\s/i);
  if (t) {
    const [, h1, m1, ap1, h2, m2, ap2] = t;
    const endAp = ap2 ?? undefined;
    const startAp = ap1 ?? (endAp && Number(h1) <= Number(h2) ? endAp : undefined);
    let start = to24(Number(h1), Number(m1 ?? 0), startAp, true);
    const end = to24(Number(h2), Number(m2 ?? 0), endAp, true);
    // Berkeley time: "9-10" with no minutes means 9:10 to 10:00.
    if (!m1 && !m2 && !ap1 && !ap2) start = start.replace(/:00$/, ":10");
    if (end > start) {
      out.start = start;
      out.end = end;
    }
    text = text.replace(t[0], " ");
  }

  const words = text.trim().split(/\s+/).filter(Boolean);
  // Day tokens are read from the end, so "CHEM 1A MWF" keeps "CHEM 1A".
  const found: number[] = [];
  while (words.length > 1) {
    const d = days(words[words.length - 1]);
    if (!d) break;
    found.unshift(...d);
    words.pop();
  }
  if (found.length) out.weekdays = [...new Set(found)].sort();
  if (words.length) out.code = words.join(" ").toUpperCase().slice(0, 30);
  return out;
}
