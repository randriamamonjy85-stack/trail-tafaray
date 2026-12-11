import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/supabase/require-admin";

const PAGE_SIZE = 50;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const gate = await requireAdminSession();
  if (gate.response) return gate.response;
  const rawOffset = new URL(request.url).searchParams.get("offset") || "0";
  if (!/^\d{1,7}$/.test(rawOffset) || Number(rawOffset) > 1_000_000) {
    return NextResponse.json({ error: "Page invalide." }, { status: 400 });
  }
  const offset = Number(rawOffset);
  const db = gate.admin!;
  const [list, unread] = await Promise.all([
    db.from("contact_messages")
      .select("id,created_at,nom,email,message,lu", { count: "exact" })
      .order("created_at", { ascending: false }).order("id", { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1),
    db.from("contact_messages").select("id", { count: "exact", head: true }).eq("lu", false),
  ]);
  if (list.error || unread.error || list.count === null || unread.count === null) {
    console.error("[messages] lecture impossible", list.error || unread.error);
    return NextResponse.json({ error: "Lecture des messages impossible." }, { status: 500 });
  }
  return NextResponse.json(
    { messages: list.data, total: list.count, unread: unread.count },
    { headers: { "Cache-Control": "no-store" } }
  );
}

async function messageId(request: Request): Promise<string | null> {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) return null;
    const id = (body as Record<string, unknown>).id;
    return typeof id === "string" && UUID.test(id) ? id : null;
  } catch {
    return null;
  }
}

export async function PATCH(request: Request) {
  const gate = await requireAdminSession();
  if (gate.response) return gate.response;
  const id = await messageId(request);
  if (!id) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const { data, error } = await gate.admin!.from("contact_messages").update({ lu: true }).eq("id", id).select("id");
  if (error) {
    console.error("[messages] mise à jour impossible", error);
    return NextResponse.json({ error: "Mise à jour impossible." }, { status: 500 });
  }
  if (!data.length) return NextResponse.json({ error: "Message introuvable." }, { status: 404 });
  return NextResponse.json({ success: true });
}

export async function DELETE(request: Request) {
  const gate = await requireAdminSession();
  if (gate.response) return gate.response;
  const id = await messageId(request);
  if (!id) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  const { data, error } = await gate.admin!.from("contact_messages").delete().eq("id", id).select("id");
  if (error) {
    console.error("[messages] suppression impossible", error);
    return NextResponse.json({ error: "Suppression impossible." }, { status: 500 });
  }
  if (!data.length) return NextResponse.json({ error: "Message introuvable." }, { status: 404 });
  return NextResponse.json({ success: true });
}
