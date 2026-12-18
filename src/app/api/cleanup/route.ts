import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Run daily by Vercel Cron (see vercel.json). Deletes check-in photos older
// than 48 hours. The check-in row and photo hash stay.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const cutoff = new Date(Date.now() - 48 * 3600_000).toISOString();
  let deleted = 0;

  for (let round = 0; round < 20; round++) {
    const { data: rows, error } = await admin
      .from("checkins")
      .select("id, photo_path")
      .is("photo_deleted_at", null)
      .lt("created_at", cutoff)
      .limit(500);
    if (error) return NextResponse.json({ error: error.message, deleted }, { status: 500 });
    if (!rows?.length) break;

    const { error: rmErr } = await admin.storage.from("checkins").remove(rows.map((r) => r.photo_path));
    if (rmErr) return NextResponse.json({ error: rmErr.message, deleted }, { status: 500 });

    const { error: upErr } = await admin
      .from("checkins")
      .update({ photo_deleted_at: new Date().toISOString() })
      .in("id", rows.map((r) => r.id));
    if (upErr) return NextResponse.json({ error: upErr.message, deleted }, { status: 500 });
    deleted += rows.length;
  }

  return NextResponse.json({ deleted });
}
