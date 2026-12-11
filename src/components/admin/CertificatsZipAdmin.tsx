"use client";

import { useState } from "react";
import JSZip from "jszip";
import type { CertificatIndex } from "@/lib/certificats";

export default function CertificatsZipAdmin() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const [total, setTotal] = useState(0);
  const [message, setMessage] = useState("");

  async function importer() {
    if (!file || busy) return;
    setBusy(true); setDone(0); setTotal(0); setMessage("");
    let uploaded = 0;
    try {
      if (file.size > 500 * 1024 * 1024) throw new Error("Le ZIP dépasse 500 Mo.");
      const zip = await JSZip.loadAsync(file, { checkCRC32: true });
      const manifest = zip.file("certificats-index.json");
      if (!manifest) throw new Error("certificats-index.json absent du ZIP.");
      const parsed: unknown = JSON.parse(await manifest.async("string"));
      if (!Array.isArray(parsed) || !parsed.length || parsed.length > 10000) throw new Error("Index de certificats invalide ou vide.");
      const rows = parsed as CertificatIndex[];
      const seen = new Set<string>();
      for (const row of rows) {
        if (!row || typeof row.dossard !== "string" || !row.dossard.trim() ||
          typeof row.nom !== "string" || !row.nom.trim() || typeof row.prenom !== "string" || !row.prenom.trim() ||
          typeof row.course !== "string" || !row.course.trim() ||
          typeof row.fichier_pdf !== "string" || !/^certificats\/[0-9]{6}\.pdf$/.test(row.fichier_pdf) || !zip.file(row.fichier_pdf)) {
          throw new Error("L’index contient un certificat invalide ou un PDF absent.");
        }
        const key = row.course + "\u0000" + row.dossard.trim();
        if (seen.has(key)) throw new Error("Dossard en double pour une course : " + row.dossard);
        seen.add(key);
      }
      setTotal(rows.length);
      for (const row of rows) {
        const pdf = await zip.file(row.fichier_pdf)!.async("blob");
        const form = new FormData();
        form.append("pdf", pdf, "certificat.pdf");
        form.append("metadata", JSON.stringify(row));
        const response = await fetch("/api/certificats", { method: "POST", body: form });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Échec de l’import.");
        uploaded++;
        setDone(uploaded);
      }
      setMessage(`${uploaded} certificat(s) importé(s).`);
    } catch (error) {
      setMessage(`Import interrompu après ${uploaded} certificat(s) : ${error instanceof Error ? error.message : "erreur inconnue"}`);
    } finally { setBusy(false); }
  }

  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-6 max-w-3xl space-y-4">
      <h2 className="text-xl font-bold text-[#1F2C3F]">Certificats finisher</h2>
      <p className="text-sm text-stone-600">Importez le ZIP préparé dans Trail Master Hub. Les certificats d’une même course et d’un même dossard sont remplacés.</p>
      <input type="file" accept=".zip,application/zip" disabled={busy} onChange={e => setFile(e.target.files?.[0] || null)} />
      <button type="button" disabled={!file || busy} onClick={importer} className="block bg-[#1F2C3F] text-white px-6 py-2 rounded-full font-medium disabled:opacity-50">
        Importer les certificats
      </button>
      {total > 0 && <div><progress className="w-full" value={done} max={total} /><p className="text-sm">{done} / {total}</p></div>}
      {message && <p role="status" className="text-sm text-stone-700">{message}</p>}
    </div>
  );
}
