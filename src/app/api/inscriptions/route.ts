import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdminSession } from "@/lib/supabase/require-admin";
import { coursePrefix, generateReference, formatDate } from "@/lib/types";
import {
  computeCategory,
  parseDateNaissance,
  type CategoryRule,
} from "@/lib/categories-engine";
import { clientIp, enforceLimits, RateLimitUnavailableError } from "@/lib/rate-limit-shared";
import { sanitizeText } from "@/lib/sanitize";

class InvalidInputError extends Error {}

function field(value: unknown, max: number): string {
  const clean = sanitizeText(value, max);
  if (clean === null) throw new InvalidInputError();
  return clean;
}

function isValidEmail(email: string): boolean {
  if (!email) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/** GET : réservé admin */
export async function GET() {
  const gate = await requireAdminSession();
  if (gate.response) return gate.response;

  const supabase = gate.admin!;
  const { data, error } = await supabase
    .from("inscriptions")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const mapped = (data || []).map((row: any) => ({
    id: row.id,
    reference: row.reference,
    prenom: row.prenom,
    nom: row.nom,
    dateNaissance: row.date_naissance,
    genre: row.genre,
    categorie: row.categorie,
    nationalite: row.nationalite,
    email: row.email,
    telephone: row.telephone,
    adresse: row.adresse,
    organisation: row.organisation,
    tailleTee: row.taille_tee,
    navette: row.navette,
    placesNavette: row.places_navette,
    course: row.course,
    contactUrgence: row.contact_urgence,
    telephoneUrgence: row.telephone_urgence,
    numeroIdentite: row.numero_identite,
    statut: row.statut,
    creeLe: row.cree_le,
    operateur: row.operateur,
    referencePaiement: row.reference_paiement,
    montantDeclare: row.montant_declare,
    exporte: row.exporte,
    dateExport: row.date_export,
  }));

  return NextResponse.json(mapped);
}

/** POST : public (inscription) — montants et catégorie recalculés côté serveur */
export async function POST(request: Request) {
  try {
    const supabase = createAdminClient();
    const ip = clientIp(request);
    if (!await enforceLimits(supabase, [
      { prefix: "inscription-ip-min", raw: ip, limit: 6, windowMs: 60_000 },
      { prefix: "inscription-ip-hour", raw: ip, limit: 30, windowMs: 3_600_000 },
    ], true)) {
      return NextResponse.json(
        { success: false, error: "Trop de tentatives. Réessayez dans une minute." },
        { status: 429 }
      );
    }

    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > 20_000) {
      return NextResponse.json({ success: false, error: "Données trop volumineuses." }, { status: 413 });
    }
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      throw new InvalidInputError();
    }
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        (body.website != null && body.website !== "")) throw new InvalidInputError();

    const prenom = field(body.prenom, 80);
    const nom = field(body.nom, 80);
    const dateNaissance = field(body.dateNaissance, 20);
    const genre = field(body.genre, 20);
    const nationalite = field(body.nationalite, 80);
    const email = field(body.email, 150);
    if (typeof body.email === "string" && /[\u0000-\u001f\u007f-\u009f]/.test(body.email)) throw new InvalidInputError();
    const telephone = field(body.telephone, 25);
    const adresse = field(body.adresse, 250);
    const organisation = field(body.organisation, 80);
    const courseInput = field(body.course, 200);
    const courseId = body.courseId;
    const contactUrgence = field(body.contactUrgence, 80);
    const telephoneUrgence = field(body.telephoneUrgence, 25);
    const numeroIdentite = field(body.numeroIdentite, 80);
    const operateur = field(body.operateur, 40);
    const referencePaiement = field(body.referencePaiement, 80);
    const navette = body.navette === "Oui" ? "Oui" : "Non";
    let placesNavette = Math.max(0, Math.min(20, Number(body.placesNavette) || 0));
    if (navette === "Non") placesNavette = 0;
    if (navette === "Oui" && placesNavette < 1) placesNavette = 1;
    let tailleTee = field(body.tailleTee, 10);

    // Inscriptions ouvertes ?
    const { data: settings } = await supabase
      .from("site_settings")
      .select("*")
      .eq("id", 1)
      .single();

    if (settings && settings.inscriptions_ouvertes === false) {
      return NextResponse.json(
        { success: false, error: "Les inscriptions sont fermées." },
        { status: 403 }
      );
    }

    if (body.acceptReglement !== true && body.acceptReglement !== "true" && body.acceptReglement !== 1) {
      return NextResponse.json(
        { success: false, error: "Vous devez accepter le règlement." },
        { status: 400 }
      );
    }

    if (!prenom || !nom || !dateNaissance || !genre || !courseInput.trim() || !telephone || !numeroIdentite) {
      return NextResponse.json(
        { success: false, error: "Champs obligatoires manquants." },
        { status: 400 }
      );
    }

    if (!parseDateNaissance(dateNaissance)) {
      return NextResponse.json(
        { success: false, error: "Date de naissance invalide (format JJ/MM/AAAA)." },
        { status: 400 }
      );
    }

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { success: false, error: "Adresse e-mail invalide." },
        { status: 400 }
      );
    }

    if (genre !== "Homme" && genre !== "Femme") {
      return NextResponse.json({ success: false, error: "Genre invalide." }, { status: 400 });
    }

    if (courseId != null && (typeof courseId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(courseId))) {
      return NextResponse.json({ success: false, error: "Identifiant de course invalide." }, { status: 400 });
    }
    const courseQuery = supabase.from("courses").select("nom,tarif,type_epreuve,tee_shirt").eq("active", true);
    const { data: courseData, error: courseError } = await courseQuery
      .eq(courseId ? "id" : "nom", courseId || courseInput).maybeSingle();
    if (courseError) {
      console.error("[inscriptions] lecture de la course", courseError);
      return NextResponse.json({ success: false, error: "Vérification de la course impossible." }, { status: 500 });
    }
    if (!courseData) {
      return NextResponse.json({ success: false, error: "Cette course n'est plus disponible." }, { status: 400 });
    }
    if (courseData.nom !== courseInput) {
      return NextResponse.json({ success: false, error: "La course a changé. Actualisez la page avant de vous inscrire." }, { status: 409 });
    }
    const course: string = courseData.nom;
    if (courseData.tee_shirt === false) tailleTee = "";
    const prixCourse = Number(courseData.tarif ?? 0);
    if (!Number.isSafeInteger(prixCourse) || prixCourse < 0) {
      console.error("[inscriptions] tarif de course invalide");
      return NextResponse.json({ success: false, error: "Tarif de la course indisponible." }, { status: 500 });
    }
    if (typeof body.prixCourseAffiche !== "number" || body.prixCourseAffiche !== prixCourse) {
      return NextResponse.json({ success: false, error: "Le tarif a changé ou la page est ancienne. Actualisez-la avant de vous inscrire." }, { status: 409 });
    }

    // Catégorie auto
    const { data: rulesData } = await supabase
      .from("category_rules")
      .select("*")
      .eq("actif", true);
    const rules = (rulesData || []) as CategoryRule[];
    const categorie = computeCategory(dateNaissance, genre, course, rules, {
      referenceDate: settings?.date_reference_categories || settings?.date_evenement,
      referenceYear: settings?.annee_reference_categories || 2026,
      typeEpreuve: courseData.type_epreuve,
    });
    // Toujours une catégorie (HC si hors grilles)
    if (!categorie) {
      return NextResponse.json(
        { success: false, error: "Impossible de calculer la catégorie." },
        { status: 400 }
      );
    }

    // Montants serveur
    const tarifNavette = Number(settings?.tarif_navette ?? 20000) || 20000;
    const montantNavette = navette === "Oui" ? tarifNavette * placesNavette : 0;

    let frais = 0;
    const mode = settings?.mm_frais_mode || "fixe";
    const base = prixCourse + montantNavette;
    const op = operateur.toLowerCase();
    let fraisConfig = 0;
    if (op.includes("mvola")) fraisConfig = Number(settings?.mm_frais_mvola ?? 0);
    else if (op.includes("orange")) fraisConfig = Number(settings?.mm_frais_orange ?? 0);
    else if (op.includes("airtel")) fraisConfig = Number(settings?.mm_frais_airtel ?? 0);

    if (mode === "pourcent") frais = Math.round((base * fraisConfig) / 100);
    else frais = fraisConfig;

    const montantTotal = base + frais;

    let reference: string;
    if (coursePrefix(course) === "TTTXX") {
      reference = `TTTX${crypto.randomUUID().replace(/-/g, "").toUpperCase()}`;
    } else {
      let sequence = 1;
      try {
        const { data: counterRow } = await supabase
          .from("reference_counters")
          .select("last_seq")
          .eq("course", course)
          .maybeSingle();
        if (counterRow && typeof counterRow.last_seq === "number") {
          sequence = counterRow.last_seq + 1;
          await supabase
            .from("reference_counters")
            .upsert({ course, last_seq: sequence }, { onConflict: "course" });
        } else {
          // Fallback : max numérique extrait des références existantes (ne recule pas si suppressions)
          const { data: refs } = await supabase
            .from("inscriptions")
            .select("reference")
            .eq("course", course);
          let maxSeq = 0;
          for (const r of refs || []) {
            const m = String(r.reference || "").match(/(\d+)$/);
            if (m) maxSeq = Math.max(maxSeq, parseInt(m[1], 10));
          }
          sequence = maxSeq + 1;
          await supabase
            .from("reference_counters")
            .upsert({ course, last_seq: sequence }, { onConflict: "course" });
        }
      } catch {
        const { count } = await supabase
          .from("inscriptions")
          .select("*", { count: "exact", head: true })
          .eq("course", course);
        sequence = (count || 0) + 1;
      }
      reference = generateReference(course, sequence);
    }
    const now = new Date();
    const acceptedAt = now.toISOString();

    const { error } = await supabase.from("inscriptions").insert({
      reference,
      prenom,
      nom,
      date_naissance: dateNaissance,
      genre,
      categorie,
      nationalite,
      email: email || null,
      telephone,
      adresse,
      organisation,
      taille_tee: tailleTee || null,
      navette,
      places_navette: placesNavette,
      course,
      contact_urgence: contactUrgence,
      telephone_urgence: telephoneUrgence,
      numero_identite: numeroIdentite,
      statut: "En attente",
      cree_le: formatDate(now),
      operateur,
      reference_paiement: referencePaiement,
      montant_declare: montantTotal,
      exporte: false,
      reglement_accepte_at: acceptedAt,
    });

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      reference,
      categorie,
      montantTotal,
      message: "Inscription enregistrée en statut En attente",
    });
  } catch (error) {
    if (error instanceof InvalidInputError) {
      return NextResponse.json({ success: false, error: "Données invalides ou trop longues." }, { status: 400 });
    }
    if (error instanceof RateLimitUnavailableError) {
      return NextResponse.json({ success: false, error: "Inscription temporairement indisponible. Réessayez plus tard." }, { status: 503 });
    }
    console.error("[inscriptions] erreur", error);
    return NextResponse.json(
      { success: false, error: "Erreur lors de l'enregistrement" },
      { status: 500 }
    );
  }
}
