import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

/** Mise à jour publique du fichier des résultats en direct.
 *
 * Sécurisé par le header Authorization: Bearer <token> comparé à
 * LIVE_PUSH_SECRET (par défaut "TMH_LIVE_2026").
 * Ecrit le body JSON dans le bucket public `certificats`, chemin `live/results.json`.
 */
export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("authorization") ?? "";
    const expectedToken = process.env.LIVE_PUSH_SECRET || "TMH_LIVE_2026";
    const bearerPrefix = "Bearer ";
    if (!authHeader.startsWith(bearerPrefix)) {
      return NextResponse.json({ error: "Authorization Bearer requis." }, { status: 401 });
    }
    const token = authHeader.slice(bearerPrefix.length);
    if (!token || token !== expectedToken) {
      return NextResponse.json({ error: "Token invalide." }, { status: 401 });
    }

    const bodyText = await request.text();
    if (!bodyText || bodyText.length === 0) {
      return NextResponse.json({ error: "Body JSON requis." }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { error } = await supabase.storage
      .from("certificats")
      .upload("live/results.json", new TextEncoder().encode(bodyText), {
        contentType: "application/json",
        upsert: true,
        cacheControl: "5",
      });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, path: "live/results.json" });
  } catch {
    return NextResponse.json({ error: "Échec de l'écriture des résultats en direct." }, { status: 500 });
  }
}
