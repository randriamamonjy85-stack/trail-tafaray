import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdminSession } from "@/lib/supabase/require-admin";
import { normaliserNom } from "@/lib/certificats";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const dossard = (url.searchParams.get("dossard") || "").trim();
  const nom = normaliserNom(url.searchParams.get("nom") || "");
  const prenom = normaliserNom(url.searchParams.get("prenom") || "");
  if ((!dossard && (!nom || !prenom)) || dossard.length > 50 || nom.length > 100 || prenom.length > 100) {
    return NextResponse.json({ error: "Indiquez un dossard ou un nom et un prénom." }, { status: 400 });
  }
  const supabase = createAdminClient();
  let query = supabase.from("certificats_finishers").select("dossard,nom,prenom,course,categorie,temps,fichier_pdf").limit(50);
  query = dossard ? query.eq("dossard", dossard) : query.eq("nom_normalise", nom).eq("prenom_normalise", prenom);
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: "Recherche indisponible." }, { status: 500 });
  const results = (data || []).map(({ fichier_pdf, ...row }) => ({
    ...row, url: supabase.storage.from("certificats").getPublicUrl(fichier_pdf).data.publicUrl,
  }));
  return NextResponse.json(results, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const gate = await requireAdminSession();
  if (gate.response) return gate.response;
  try {
    const form = await request.formData();
    const file = form.get("pdf");
    const raw = form.get("metadata");
    if (!(file instanceof File) || typeof raw !== "string" || file.size < 5 || file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "Fichier PDF invalide ou trop volumineux." }, { status: 400 });
    }
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Données invalides");
    const row = value as Record<string, unknown>;
    const text = (key: string, required = false) => {
      const v = row[key] == null ? "" : String(row[key]).trim();
      if (v.length > 200 || (required && !v)) throw new Error("Champ invalide : " + key);
      return v;
    };
    const rank = (key: string) => {
      const v = row[key];
      if (v == null || v === "") return null;
      const n = Number(v);
      if (!Number.isSafeInteger(n) || n < 1) throw new Error("Rang invalide : " + key);
      return n;
    };
    const dossard = text("dossard", true), nom = text("nom", true), prenom = text("prenom", true), course = text("course", true);
    const metadata = { dossard, nom, prenom, course, categorie: text("categorie"), temps: text("temps"),
      rang_scratch: rank("rang_scratch"), rang_sexe: rank("rang_sexe"), rang_cat: rank("rang_cat"),
      nom_normalise: normaliserNom(nom), prenom_normalise: normaliserNom(prenom), updated_at: new Date().toISOString() };
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") throw new Error("Le fichier n'est pas un PDF.");
    const path = crypto.randomUUID() + ".pdf";
    const storage = gate.admin!.storage.from("certificats");
    const upload = await storage.upload(path, bytes, { contentType: "application/pdf", upsert: false });
    if (upload.error) throw new Error(upload.error.message);
    const result = await gate.admin!.from("certificats_finishers").upsert({ ...metadata, fichier_pdf: path }, { onConflict: "course,dossard" });
    if (result.error) {
      const cleanup = await storage.remove([path]);
      if (cleanup.error) console.error("Nettoyage du PDF impossible :", cleanup.error);
      throw new Error(result.error.message);
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[certificats] import", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Import impossible." }, { status: 400 });
  }
}
