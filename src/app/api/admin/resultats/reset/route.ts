import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/supabase/require-admin";

export const runtime = "nodejs";

/**
 * POST /api/admin/resultats/reset
 *
 * Supprime tous les résultats publiés de la table `certificats_finishers`.
 * Réservé aux administrateurs.
 */
export async function POST() {
  const gate = await requireAdminSession();
  if (gate.response) return gate.response;

  try {
    const { error } = await gate.admin!.from("certificats_finishers").delete().neq(
      "id",
      "00000000-0000-0000-0000-000000000000"
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Échec de la suppression des résultats publiés." },
      { status: 500 }
    );
  }
}