import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { classesFromScreenshot, ImportError } from "@/lib/import/screenshot";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

// Base64 of a ~3.5 MB image. The browser shrinks screenshots well below this.
const MAX_CHARS = 4_800_000;

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "Screenshot import isn't set up yet. Use a calendar file or add classes by hand." }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const image = body?.image;
  const mediaType = body?.mediaType;
  if (
    typeof image !== "string" ||
    image.length > MAX_CHARS ||
    !/^[A-Za-z0-9+/]+=*$/.test(image) ||
    (mediaType !== "image/jpeg" && mediaType !== "image/png")
  ) {
    return NextResponse.json({ error: "That image couldn't be used. Try another screenshot." }, { status: 400 });
  }

  const { error: limit } = await supabase.rpc("start_schedule_import");
  if (limit) return NextResponse.json({ error: limit.message }, { status: 429 });

  try {
    const classes = await classesFromScreenshot(image, mediaType);
    if (!classes.length) {
      return NextResponse.json({ error: "No weekly classes found in that screenshot." }, { status: 422 });
    }
    return NextResponse.json({ classes });
  } catch (e) {
    if (e instanceof ImportError) return NextResponse.json({ error: e.message }, { status: 422 });
    if (e instanceof Anthropic.RateLimitError) {
      return NextResponse.json({ error: "Too many imports right now. Try again in a minute." }, { status: 503 });
    }
    console.error("import-schedule", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
    return NextResponse.json({ error: "Couldn't read the screenshot right now. Try again later." }, { status: 502 });
  }
}
