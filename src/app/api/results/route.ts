import { NextResponse } from "next/server";
import { getSettings } from "@/lib/settings";
import { chargerResultats } from "@/lib/resultats-server";

/** Public : résultats seulement si settings.resultats_visibles */
export async function GET() {
  const settings = await getSettings();
  if (!settings.resultats_visibles) {
    return NextResponse.json([]);
  }
  try {
    const rows = await chargerResultats();
    return NextResponse.json(rows.map((row) => ({ ...row, position: row.rang_scratch })));
  } catch (error) {
    console.error("[resultats] API", error);
    return NextResponse.json({ error: "Lecture des résultats impossible." }, { status: 500 });
  }
}

/** Saisie manuelle coupée. Source officielle : import TMH / GmCAP. */
export async function POST() {
  return NextResponse.json(
    {
      error:
        "La saisie manuelle des résultats est désactivée. La source officielle est l'import TMH / GmCAP (onglet Certificats).",
    },
    { status: 410 }
  );
}
