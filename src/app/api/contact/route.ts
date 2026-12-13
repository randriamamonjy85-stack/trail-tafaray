import { NextResponse } from "next/server";
import { sendValidationEmail } from "@/lib/notify";
import { clientIp, enforceLimits, RateLimitUnavailableError } from "@/lib/rate-limit-shared";
import { sanitizeText } from "@/lib/sanitize";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error("[contact] Supabase non configuré");
    return NextResponse.json({ error: "Envoi temporairement indisponible. Écrivez-nous par e-mail." }, { status: 503 });
  }
  const supabase = createAdminClient();
  try {
    if (!await enforceLimits(supabase, [
      { prefix: "contact-ip-min", raw: clientIp(request), limit: 3, windowMs: 60_000 },
      { prefix: "contact-ip-hour", raw: clientIp(request), limit: 5, windowMs: 3_600_000 },
    ], true)) {
      return NextResponse.json({ error: "Trop de messages envoyés. Réessayez plus tard." }, { status: 429 });
    }
  } catch (error) {
    if (!(error instanceof RateLimitUnavailableError)) throw error;
    return NextResponse.json({ error: "Envoi temporairement indisponible. Réessayez plus tard." }, { status: 503 });
  }
  const bodyText = await request.text();
  if (Buffer.byteLength(bodyText, "utf8") > 20_000) {
    return NextResponse.json({ error: "Message trop volumineux." }, { status: 413 });
  }
  let value: unknown;
  try {
    value = JSON.parse(bodyText);
  } catch {
    return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  }
  const body = value as Record<string, unknown>;
  if (body.website != null && body.website !== "") {
    return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  }
  if (typeof body.nom !== "string" || typeof body.email !== "string" || typeof body.message !== "string") {
    return NextResponse.json({ error: "Tous les champs sont obligatoires." }, { status: 400 });
  }
  const nom = sanitizeText(body.nom, 80);
  const email = body.email.trim();
  const message = sanitizeText(body.message, 1500);
  if (!nom ||
      email.length > 254 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) ||
      !message) {
    return NextResponse.json({ error: "Vérifiez votre nom, votre e-mail et votre message." }, { status: 400 });
  }
  try {
    if (!await enforceLimits(supabase, [
      { prefix: "contact-email-hour", raw: email.toLowerCase(), limit: 5, windowMs: 3_600_000 },
    ], true)) {
      return NextResponse.json({ error: "Trop de messages envoyés. Réessayez plus tard." }, { status: 429 });
    }
  } catch (error) {
    if (!(error instanceof RateLimitUnavailableError)) throw error;
    return NextResponse.json({ error: "Envoi temporairement indisponible. Réessayez plus tard." }, { status: 503 });
  }
  const { error } = await supabase.from("contact_messages").insert({ nom, email, message });
  if (error) {
    console.error("[contact] enregistrement impossible", error);
    return NextResponse.json({ error: "Enregistrement impossible. Réessayez ou écrivez-nous par e-mail." }, { status: 500 });
  }
  const mail = await sendValidationEmail({
    to: "trailtafaray@gmail.com",
    replyTo: email,
    subject: "Nouveau message de contact Trail Tafaray",
    text: `Nom : ${nom}\nE-mail : ${email}\n\n${message}`,
  });
  if (!mail.ok) console.error("[contact] notification non envoyée :", mail.reason);
  return NextResponse.json({ success: true, notificationSent: mail.ok });
}
