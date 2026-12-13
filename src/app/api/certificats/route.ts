import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdminSession } from "@/lib/supabase/require-admin";
import { normaliserNationalite, normaliserNom } from "@/lib/certificats";
import { clientIp, enforceLimits, RateLimitUnavailableError } from "@/lib/rate-limit-shared";
import { sanitizeSearch, sanitizeText } from "@/lib/sanitize";

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get("admin") === "count") {
    const gate = await requireAdminSession();
    if (gate.response) return gate.response;
    const { count, error } = await gate.admin!.from("certificats_finishers").select("id", { count: "exact", head: true });
    if (error) {
      console.error("[certificats] comptage", error);
      return NextResponse.json({ error: "Comptage des certificats impossible." }, { status: 500 });
    }
    return NextResponse.json({ count }, { headers: { "Cache-Control": "no-store" } });
  }
  if (url.searchParams.get("admin") === "keys") {
    const gate = await requireAdminSession();
    if (gate.response) return gate.response;
    const after = url.searchParams.get("after");
    if (after && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(after)) {
      return NextResponse.json({ error: "Curseur invalide." }, { status: 400 });
    }
    let query = gate.admin!.from("certificats_finishers").select("id,course,dossard").order("id").limit(500);
    if (after) query = query.gt("id", after);
    const { data, error } = await query;
    if (error) {
      console.error("[certificats] liste des clés", error);
      return NextResponse.json({ error: "Lecture des certificats publiés impossible." }, { status: 500 });
    }
    return NextResponse.json({ rows: data, next: data.length ? data[data.length - 1].id : null }, { headers: { "Cache-Control": "no-store" } });
  }
  const supabase = createAdminClient();
  try {
    if (!await enforceLimits(supabase, [
      { prefix: "cert-zip-ip-min", raw: clientIp(request), limit: 8, windowMs: 60_000 },
      { prefix: "cert-zip-ip-hour", raw: clientIp(request), limit: 40, windowMs: 3_600_000 },
    ], true)) return NextResponse.json({ error: "Trop de tentatives. Réessayez plus tard." }, { status: 429 });
  } catch (error) {
    if (!(error instanceof RateLimitUnavailableError)) throw error;
    return NextResponse.json({ error: "Recherche temporairement indisponible." }, { status: 503 });
  }
  const dossard = sanitizeSearch(url.searchParams.get("dossard"), 25);
  const rawNom = sanitizeSearch(url.searchParams.get("nom"), 60);
  const nom = rawNom ? normaliserNom(rawNom).replace(/\s+/g, "") : "";
  if (!dossard || !nom) {
    return NextResponse.json({ error: "Indiquez un dossard et un nom valides, sans caractères spéciaux." }, { status: 400 });
  }
  try {
    if (!await enforceLimits(supabase, [
      { prefix: "cert-zip-bib-hour", raw: dossard, limit: 20, windowMs: 3_600_000 },
    ], true)) return NextResponse.json({ error: "Trop de tentatives. Réessayez plus tard." }, { status: 429 });
  } catch (error) {
    if (!(error instanceof RateLimitUnavailableError)) throw error;
    return NextResponse.json({ error: "Recherche temporairement indisponible." }, { status: 503 });
  }
  const results: { dossard: string; nom: string; prenom: string; course: string; temps: string | null; rang_scratch: number | null; url: string }[] = [];
  let after: string | null = null;
  while (true) {
    let query = supabase.from("certificats_finishers")
      .select("id,dossard,nom,prenom,course,temps,rang_scratch,fichier_pdf")
      .eq("dossard", dossard).order("id").limit(500);
    if (after) query = query.gt("id", after);
    const { data, error } = await query;
    if (error) {
      console.error("[certificats] recherche", error);
      return NextResponse.json({ error: "Recherche indisponible." }, { status: 500 });
    }
    if (!data.length) break;
    for (const row of data) {
      if (normaliserNom(row.nom).replace(/\s+/g, "") !== nom) continue;
      const signed = await supabase.storage.from("certificats").createSignedUrl(row.fichier_pdf, 300);
      if (signed.error) {
        console.error("[certificats] signature", signed.error);
        return NextResponse.json({ error: "Certificat temporairement indisponible." }, { status: 500 });
      }
      results.push({ dossard: row.dossard, nom: row.nom, prenom: row.prenom, course: row.course, temps: row.temps, rang_scratch: row.rang_scratch, url: signed.data.signedUrl });
    }
    after = data[data.length - 1].id;
  }
  return NextResponse.json(results, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const gate = await requireAdminSession();
  if (gate.response) return gate.response;
  let value: unknown;
  try {
    value = await request.json();
  } catch {
    return NextResponse.json({ error: "Données JSON invalides." }, { status: 400 });
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  }
  const body = value as Record<string, unknown>;
  const storage = gate.admin!.storage.from("certificats");
  if (body.action === "prepare") {
    const path = `zip-imports/${crypto.randomUUID()}.pdf`;
    const { data, error } = await storage.createSignedUploadUrl(path);
    if (error) {
      console.error("[certificats] préparation", error);
      return NextResponse.json({ error: "Préparation de l'envoi impossible." }, { status: 500 });
    }
    return NextResponse.json({ path, token: data.token });
  }
  if (body.action !== "finish" || typeof body.path !== "string" ||
      !/^zip-imports\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.pdf$/i.test(body.path)) {
    return NextResponse.json({ error: "Action ou chemin invalide." }, { status: 400 });
  }
  const path = body.path;
  try {
    if (!body.metadata || typeof body.metadata !== "object" || Array.isArray(body.metadata)) throw new Error("Données invalides");
    const row = body.metadata as Record<string, unknown>;
    const text = (key: string, required = false) => {
      const input = row[key] == null ? "" : String(row[key]);
      const max = key === "dossard" ? 25 : key === "nom" || key === "prenom" ? 80 : 200;
      const v = key === "dossard" ? sanitizeSearch(input, max) : sanitizeText(input, max);
      if (v === null || (required && !v)) throw new Error("Champ invalide : " + key);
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
    const nationalite = normaliserNationalite(row.nationalite, row.nationality, row.pays, row.nat);
    if (!nationalite) throw new Error("Nationalité invalide : indiquez un code pays ISO.");
    const rawSexe = text("sexe").toUpperCase();
    const sexe = rawSexe === "" ? null : rawSexe === "F" || rawSexe === "FEMME" ? "F" : rawSexe === "H" || rawSexe === "M" || rawSexe === "HOMME" ? "H" : null;
    if (rawSexe && !sexe) throw new Error("Sexe invalide : " + rawSexe);
    const metadata = { dossard, nom, prenom, nationalite, course, sexe, categorie: text("categorie"), temps: text("temps"),
      rang_scratch: rank("rang_scratch"), rang_sexe: rank("rang_sexe"), rang_cat: rank("rang_cat"),
      nom_normalise: normaliserNom(nom), prenom_normalise: normaliserNom(prenom), updated_at: new Date().toISOString() };
    const { data: file, error: downloadError } = await storage.download(path);
    if (downloadError || !file) throw new Error("PDF envoyé introuvable.");
    if (file.size < 5 || file.size > 10 * 1024 * 1024 ||
        await file.slice(0, 5).text() !== "%PDF-") throw new Error("Fichier PDF invalide ou trop volumineux.");
    const result = await gate.admin!.from("certificats_finishers").upsert(
      { ...metadata, fichier_pdf: path },
      { onConflict: "course,dossard", ignoreDuplicates: body.resume === true }
    ).select("id");
    if (result.error) throw new Error(result.error.message);
    if (result.data.length === 0) {
      const cleanup = await storage.remove([path]);
      if (cleanup.error) {
        console.error("[certificats] nettoyage du doublon", cleanup.error);
        return NextResponse.json({ error: "Certificat déjà publié, mais nettoyage du PDF impossible." }, { status: 500 });
      }
      return NextResponse.json({ success: true, skipped: true });
    }
    return NextResponse.json({ success: true, skipped: false });
  } catch (error) {
    const cleanup = await storage.remove([path]);
    if (cleanup.error) console.error("[certificats] nettoyage du PDF impossible", cleanup.error);
    console.error("[certificats] import", error);
    const detail = error instanceof Error ? error.message : "Import impossible.";
    return NextResponse.json({ error: cleanup.error ? `${detail} Nettoyage du PDF impossible.` : detail }, { status: 400 });
  }
}

export async function DELETE() {
  const gate = await requireAdminSession();
  if (gate.response) return gate.response;
  const db = gate.admin!;
  const { data, error } = await db.from("certificats_finishers").select("id,fichier_pdf").limit(100);
  if (error) {
    console.error("[certificats] lecture avant suppression", error);
    return NextResponse.json({ error: "Lecture des certificats impossible." }, { status: 500 });
  }
  if (!data.length) return NextResponse.json({ deleted: 0 });
  const { error: deleteError } = await db.from("certificats_finishers").delete().in("id", data.map((row) => row.id));
  if (deleteError) {
    console.error("[certificats] suppression", deleteError);
    return NextResponse.json({ error: "Suppression des certificats impossible." }, { status: 500 });
  }
  const { error: storageError } = await db.storage.from("certificats").remove(data.map((row) => row.fichier_pdf));
  if (storageError) {
    console.error("[certificats] suppression des PDF", storageError);
    return NextResponse.json({ error: "Certificats dépubliés, mais suppression des PDF impossible. Vérifiez le stockage Supabase." }, { status: 500 });
  }
  return NextResponse.json({ deleted: data.length });
}
