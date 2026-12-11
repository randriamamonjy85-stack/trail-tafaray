import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdminSession } from "@/lib/supabase/require-admin";
import { revalidatePath } from "next/cache";

export const dynamic = "force-dynamic";

/** Public : courses actives seulement */
export async function GET(request: Request) {
  const supabase = createAdminClient();
  const { searchParams } = new URL(request.url);
  const all = searchParams.get("all") === "1";

  if (all) {
    const gate = await requireAdminSession();
    if (gate.response) return gate.response;
    const { data, error } = await gate.admin!.from("courses").select("*").order("ordre");
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data || []);
  }

  const { data, error } = await supabase
    .from("courses")
    .select("id,nom,slug,distance,denivele,type_epreuve,tarif,tee_shirt,image_url,ordre,active")
    .eq("active", true)
    .order("ordre");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data || [], { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const gate = await requireAdminSession();
  if (gate.response) return gate.response;
  const body = await request.json();
  const { error } = await gate.admin!.from("courses").insert(body);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidatePath("/", "layout");
  return NextResponse.json({ success: true });
}

export async function PATCH(request: Request) {
  const gate = await requireAdminSession();
  if (gate.response) return gate.response;
  const body = await request.json();
  const { id, ...rest } = body;
  if (!id) return NextResponse.json({ error: "id requis" }, { status: 400 });
  const { error } = await gate.admin!.from("courses").update(rest).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  revalidatePath("/", "layout");
  return NextResponse.json({ success: true });
}

export async function DELETE(request: Request) {
  const gate = await requireAdminSession();
  if (gate.response) return gate.response;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  }
  const id = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>).id : null;
  if (typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "Identifiant de course invalide." }, { status: 400 });
  }
  const db = gate.admin!;
  const { data: course, error: courseError } = await db.from("courses").select("nom").eq("id", id).maybeSingle();
  if (courseError) {
    console.error("[courses] lecture avant suppression", courseError);
    return NextResponse.json({ error: "Vérification de la course impossible." }, { status: 500 });
  }
  if (!course) return NextResponse.json({ error: "Course introuvable." }, { status: 404 });
  const { count, error: countError } = await db.from("inscriptions").select("id", { count: "exact", head: true }).eq("course", course.nom);
  if (countError || count == null) {
    console.error("[courses] vérification des inscriptions", countError);
    return NextResponse.json({ error: "Vérification des inscriptions impossible. La course n'a pas été supprimée." }, { status: 500 });
  }
  if (count > 0) {
    return NextResponse.json({ error: `Cette course possède ${count} inscription(s). Désactivez-la plutôt que de la supprimer.` }, { status: 409 });
  }
  const { data: deleted, error } = await db.from("courses").delete().eq("id", id).eq("nom", course.nom).select("id");
  if (error) {
    console.error("[courses] suppression impossible", error);
    return NextResponse.json({ error: "Suppression impossible. Vérifiez les données liées à cette course." }, { status: 500 });
  }
  if (!deleted?.length) return NextResponse.json({ error: "La course a changé ou n'existe plus. Actualisez la liste." }, { status: 409 });
  revalidatePath("/", "layout");
  return NextResponse.json({ success: true });
}
