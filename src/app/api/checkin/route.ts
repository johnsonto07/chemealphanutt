import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The browser uploads the photo to its own folder, then calls this. The server
// hashes the stored file (so the same photo can't be reused) and records the
// check-in. The database checks the lecture time against its own clock.
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const lectureId = body?.lectureId;
  const path = body?.path;
  const onCampus = typeof body?.onCampus === "boolean" ? body.onCampus : null;
  const caption = typeof body?.caption === "string" ? body.caption.slice(0, 100) : null;

  if (typeof lectureId !== "string" || !UUID.test(lectureId) || typeof path !== "string") {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  const file = path.split("/");
  if (
    file.length !== 3 ||
    file[0] !== user.id ||
    file[1] !== lectureId ||
    !/^[0-9a-f-]{36}\.jpg$/i.test(file[2])
  ) {
    return NextResponse.json({ error: "Bad photo path" }, { status: 400 });
  }

  const admin = createAdminClient();
  const bucket = admin.storage.from("checkins");
  const { data: blob, error: dlErr } = await bucket.download(path);
  if (dlErr || !blob) return NextResponse.json({ error: "Photo not found" }, { status: 400 });

  const bytes = Buffer.from(await blob.arrayBuffer());
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    await bucket.remove([path]);
    return NextResponse.json({ error: "Not a JPEG photo" }, { status: 400 });
  }
  const sha = createHash("sha256").update(bytes).digest("hex");

  const { data: id, error } = await admin.rpc("create_checkin", {
    p_user: user.id,
    p_lecture: lectureId,
    p_path: path,
    p_sha: sha,
    p_on_campus: onCampus,
    p_caption: caption,
  });
  if (error) {
    await bucket.remove([path]);
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ id });
}
