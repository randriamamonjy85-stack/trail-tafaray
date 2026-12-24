import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/supabase/require-admin";

export const runtime = "nodejs";

/**
 * POST /api/admin/live/reset
 *
 * Réinitialise le live : écrase `live/results.json` dans le bucket
 * Supabase `certificats` avec un contenu vide pour remettre le Live à zéro
 * entre deux courses. Réservé aux administrateurs.
 */
export async function POST() {
  const gate = await requireAdminSession();
  if (gate.response) return gate.response;

  try {
    const payload = JSON.stringify({ event: "", arrives: [], enCourse: [] });
    const { error } = await gate.admin!.storage
      .from("certificats")
      .upload("live/results.json", new TextEncoder().encode(payload), {
        contentType: "application/json",
        upsert: true,
      });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Échec de la réinitialisation du Live." },
      { status: 500 }
    );
  }
}