import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { cleanCode, dedupe, isDate, isHHMM, type FoundClass } from "./types";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

const Schedule = z.object({
  readable: z.boolean().describe("false if the image is not a class schedule or is too blurry to read"),
  classes: z.array(
    z.object({
      code: z.string().describe('Course as written, e.g. "CHEM 1A" or "COMPSCI 61B DIS 104"'),
      kind: z.enum(["lecture", "discussion", "lab", "other"]),
      days: z.array(z.enum(DAYS)),
      start: z.string().describe("24-hour HH:MM, exactly as shown"),
      end: z.string().describe("24-hour HH:MM, exactly as shown"),
    }),
  ),
  first_day: z.string().nullable().describe("YYYY-MM-DD if the image shows when classes start, else null"),
  last_day: z.string().nullable().describe("YYYY-MM-DD if the image shows when classes end, else null"),
});

const PROMPT = `This is a screenshot of a UC Berkeley student's class schedule (for example from CalCentral, a schedule planner, or a calendar app).

List every weekly meeting: each lecture, discussion section and lab as its own entry.
- code: the course as written (department and number, e.g. "CHEM 1A", "COMPSCI 61B"). For discussions and labs, add the type and section, e.g. "MATH 53 DIS 104".
- days: the days it meets every week. Berkeley schedules often abbreviate: M, Tu/T, W, Th/R, F, Sa, Su.
- start and end: 24-hour times exactly as shown. Berkeley classes usually start 10 minutes after the hour (e.g. 9:10 AM to 10:00 AM is "09:10" to "10:00"). Do not round.
- Skip final exams, office hours, one-time events and anything without a weekly time.
- If a time or day is cut off or unreadable, leave that meeting out rather than guessing.
- first_day and last_day: only if the image shows them.
If this is not a class schedule, set readable to false and return no classes.`;

export class ImportError extends Error {}

// Reads classes from a schedule screenshot with Claude. The image is sent to
// Anthropic for this one request and isn't stored by the app.
export async function classesFromScreenshot(image: string, mediaType: "image/jpeg" | "image/png") {
  const client = new Anthropic();
  const response = await client.beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 8000,
    output_config: { effort: "low", format: betaZodOutputFormat(Schedule) },
    // If the model declines, the API retries on its default fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: image } },
          { type: "text", text: PROMPT },
        ],
      },
    ],
  });

  if (response.stop_reason === "refusal") throw new ImportError("Couldn't read that image. Try a clearer screenshot.");
  if (response.stop_reason === "max_tokens") throw new ImportError("That schedule was too long to read. Try a smaller screenshot.");
  const out = response.parsed_output;
  if (!out) throw new ImportError("Couldn't read that image. Try a clearer screenshot.");
  if (!out.readable) throw new ImportError("That doesn't look like a class schedule. Try a screenshot of your schedule.");

  const classes: FoundClass[] = out.classes
    .map((c) => ({
      code: cleanCode(c.code),
      weekdays: [...new Set(c.days.map((d) => DAYS.indexOf(d) + 1))].sort(),
      start: c.start.padStart(5, "0"),
      end: c.end.padStart(5, "0"),
      kind: c.kind,
      include: c.kind === "lecture",
      first_day: isDate(out.first_day) ? out.first_day : null,
      last_day: isDate(out.last_day) ? out.last_day : null,
    }))
    .filter((c) => c.code && c.weekdays.length && isHHMM(c.start) && isHHMM(c.end) && c.end > c.start);
  return dedupe(classes).slice(0, 30);
}
