"use client";

import { FormEvent, useState } from "react";
import PartageCertificat, { type ResultatCertificat } from "./PartageCertificat";
import { sanitizeSearch } from "@/lib/sanitize";

export default function CertificatsPage() {
  const [dossard, setDossard] = useState("");
  const [nom, setNom] = useState("");
  const [results, setResults] = useState<ResultatCertificat[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function rechercher(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResults([]); setMessage("");
    const params = new URLSearchParams();
    const cleanDossard = sanitizeSearch(dossard, 25);
    const cleanNom = sanitizeSearch(nom, 60);
    if (!cleanDossard || !cleanNom) { setMessage("Indiquez un dossard et un nom valides, sans caractères spéciaux."); return; }
    params.set("dossard", cleanDossard);
    params.set("nom", cleanNom);
    setBusy(true);
    try {
      const response = await fetch("/api/certificats?" + params.toString(), { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Recherche impossible.");
      setResults(data);
      if (!data.length) setMessage("Aucun certificat trouvé pour cette combinaison dossard et nom.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Recherche impossible."); }
    finally { setBusy(false); }
  }

  return (
    <main className="max-w-3xl mx-auto px-4 py-16">
      <h1 className="text-4xl font-bold text-[#1F2C3F] mb-4">Certificats finisher</h1>
      <p className="text-stone-600 mb-8">Indiquez votre numéro de dossard et votre nom de famille pour retrouver votre certificat.</p>
      <form onSubmit={rechercher} className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block text-sm font-medium">N° de dossard<input required maxLength={25} value={dossard} onChange={e => setDossard(e.target.value)} className="block w-full mt-1 border border-stone-300 rounded-lg px-4 py-2" /></label>
          <label className="block text-sm font-medium">Nom de famille<input required maxLength={60} value={nom} onChange={e => setNom(e.target.value)} className="block w-full mt-1 border border-stone-300 rounded-lg px-4 py-2" /></label>
        </div>
        <button disabled={busy} className="bg-[#A1532D] text-white px-6 py-2 rounded-full font-medium disabled:opacity-50">{busy ? "Recherche…" : "Afficher mon certificat"}</button>
      </form>
      {message && <p role="status" className="mt-4 text-stone-700">{message}</p>}
      {results.length > 0 && <p className="mt-4 text-sm text-stone-500">Les liens expirent après 5 minutes. Relancez la recherche si nécessaire.</p>}
      <ul className="mt-6 space-y-3">{results.map((r, i) => <li key={i} className="bg-white rounded-xl border border-stone-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <span><strong>{r.prenom} {r.nom}</strong> · {r.course} · dossard {r.dossard}</span>
        <PartageCertificat resultat={r} />
      </li>)}</ul>
    </main>
  );
}
