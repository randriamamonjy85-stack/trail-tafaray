"use client";

import { useState } from "react";

export default function ContactPage() {
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setSending(true);
    setNotice(null);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nom: data.get("nom"), email: data.get("email"), message: data.get("message") }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Envoi impossible.");
      form.reset();
      setNotice({
        text: result.notificationSent
          ? "Votre message a bien été enregistré. Merci, nous vous répondrons dès que possible."
          : "Votre message a bien été enregistré. La notification par e-mail est indisponible ; notre équipe le consultera dans l'administration.",
        error: false,
      });
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : "Envoi impossible. Réessayez.", error: true });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
      <div className="mb-10">
        <p className="section-kicker mb-3">Écrivez-nous</p>
        <h1 className="text-4xl sm:text-5xl font-semibold text-[#0f1b2d] mb-4 tracking-tight">Contact</h1>
        <p className="text-stone-600 max-w-2xl">Une question sur les courses, les inscriptions ou le partenariat ? Nous sommes à votre écoute.</p>
      </div>
      <div className="grid gap-6 sm:grid-cols-[1fr_1.4fr]">
        <div className="premium-card rounded-3xl p-7 sm:p-8">
          <h2 className="text-lg font-semibold text-[#0f1b2d] mb-4">Association Trail Tafaray</h2>
          <p className="text-stone-600 leading-relaxed mb-4">Anjeva, Madagascar</p>
          <p className="text-stone-600">
            <span className="text-stone-500">Email :</span>{" "}
            <a href="mailto:trailtafaray@gmail.com" className="text-[#b7793d] hover:underline">trailtafaray@gmail.com</a>
          </p>
        </div>
        <div className="premium-card rounded-3xl p-7 sm:p-8">
          <form className="space-y-4" onSubmit={handleSubmit}>
            <label className="sr-only" htmlFor="contact-nom">Nom</label>
            <input id="contact-nom" name="nom" placeholder="Nom" maxLength={120} required className="w-full border border-stone-200 bg-white/80 rounded-xl px-4 py-3.5 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-4 focus:ring-[rgba(183,121,61,0.15)] focus:border-[#b7793d]" />
            <label className="sr-only" htmlFor="contact-email">E-mail</label>
            <input id="contact-email" name="email" type="email" placeholder="Email" maxLength={254} required className="w-full border border-stone-200 bg-white/80 rounded-xl px-4 py-3.5 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-4 focus:ring-[rgba(183,121,61,0.15)] focus:border-[#b7793d]" />
            <label className="sr-only" htmlFor="contact-message">Message</label>
            <textarea id="contact-message" name="message" placeholder="Message" rows={5} maxLength={5000} required className="w-full border border-stone-200 bg-white/80 rounded-xl px-4 py-3.5 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-4 focus:ring-[rgba(183,121,61,0.15)] focus:border-[#b7793d] resize-y" />
            <button type="submit" disabled={sending} className="bg-gradient-to-r from-[#b7793d] to-[#d9a441] text-[#0f1b2d] px-7 py-3 rounded-full font-semibold hover:brightness-110 transition shadow-lg shadow-black/10 disabled:opacity-60">
              {sending ? "Envoi…" : "Envoyer"}
            </button>
            {notice && <p role={notice.error ? "alert" : "status"} className={notice.error ? "text-sm text-red-700" : "text-sm text-emerald-700"}>{notice.text}</p>}
          </form>
        </div>
      </div>
    </div>
  );
}
