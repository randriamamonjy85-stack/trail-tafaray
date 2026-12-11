"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import JSZip from "jszip";
import type { CertificatIndex } from "@/lib/certificats";
import { createClient } from "@/lib/supabase/client";

async function api(method: string, body?: object) {
  const response = await fetch("/api/certificats", {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Opération impossible.");
  return data;
}

export default function CertificatsZipAdmin() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [importing, setImporting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [done, setDone] = useState(0);
  const [total, setTotal] = useState(0);
  const [published, setPublished] = useState<number | null>(null);
  const [activeFiles, setActiveFiles] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const cancel = useRef(false);

  const refreshCount = useCallback(async () => {
    const response = await fetch("/api/certificats?admin=count", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Comptage impossible.");
    setPublished(data.count);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/certificats?admin=count", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Comptage impossible.");
        if (active) setPublished(data.count);
      })
      .catch((error: unknown) => {
        if (active) setMessage(error instanceof Error ? error.message : "Comptage impossible.");
      });
    return () => { active = false; cancel.current = true; };
  }, []);

  async function importer() {
    if (!file || busy) return;
    cancel.current = false;
    setBusy(true);
    setImporting(true);
    setCancelling(false);
    setDone(0);
    setTotal(0);
    setMessage("Lecture du ZIP et vérification de l’index…");
    let uploaded = 0;
    let failure = "";
    try {
      if (file.size > 500 * 1024 * 1024) throw new Error("Le ZIP dépasse 500 Mo.");
      const zip = await JSZip.loadAsync(file);
      if (cancel.current) return;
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
        const key = row.course.trim() + "\u0000" + row.dossard.trim();
        if (seen.has(key)) throw new Error("Dossard en double pour une course : " + row.dossard);
        seen.add(key);
      }
      setTotal(rows.length);
      setMessage("");
      const storage = createClient().storage.from("certificats");
      let next = 0;
      async function worker() {
        while (!cancel.current && !failure && next < rows.length) {
          const row = rows[next++];
          const name = row.fichier_pdf;
          setActiveFiles((current) => [...current, name]);
          try {
            const pdf = await zip.file(name)!.async("blob");
            if (pdf.size < 5 || pdf.size > 10 * 1024 * 1024 || await pdf.slice(0, 5).text() !== "%PDF-") {
              throw new Error("PDF invalide ou supérieur à 10 Mo.");
            }
            if (cancel.current || failure) return;
            const { path, token } = await api("POST", { action: "prepare" });
            const { error } = await storage.uploadToSignedUrl(path, token, pdf, { contentType: "application/pdf" });
            if (error) throw new Error(error.message);
            await api("POST", { action: "finish", path, metadata: row });
            uploaded++;
            setDone(uploaded);
          } catch (error) {
            if (!failure) failure = `${name} : ${error instanceof Error ? error.message : "erreur inconnue"}`;
          } finally {
            setActiveFiles((current) => current.filter((entry) => entry !== name));
          }
        }
      }
      await Promise.all(Array.from({ length: Math.min(5, rows.length) }, () => worker()));
    } catch (error) {
      failure = error instanceof Error ? error.message : "erreur inconnue";
    } finally {
      try {
        await refreshCount();
      } catch (error) {
        failure += `${failure ? " " : ""}${error instanceof Error ? error.message : "Comptage impossible."}`;
      }
      setMessage(failure
        ? `Import interrompu après ${uploaded} certificat(s) : ${failure}`
        : cancel.current
          ? `Import annulé : ${uploaded} certificat(s) importé(s).`
          : `${uploaded} certificat(s) importé(s).`);
      setBusy(false);
      setImporting(false);
      setCancelling(false);
    }
  }

  async function reinitialiser() {
    if (busy || !window.confirm("Supprimer tous les certificats publiés et leurs PDF associés ? Cette action est irréversible.")) return;
    setBusy(true);
    setMessage("Suppression des certificats en cours…");
    let deleted = 0;
    try {
      let batch: number;
      do {
        const result = await api("DELETE");
        batch = result.deleted;
        deleted += batch;
        setMessage(`${deleted} certificat(s) supprimé(s)…`);
      } while (batch > 0);
      setMessage(`${deleted} certificat(s) supprimé(s).`);
    } catch (error) {
      setMessage(`Suppression interrompue après ${deleted} certificat(s) : ${error instanceof Error ? error.message : "erreur inconnue"}`);
    } finally {
      try {
        await refreshCount();
      } catch (error) {
        setMessage((current) => `${current} ${error instanceof Error ? error.message : "Comptage impossible."}`);
      }
      setBusy(false);
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-6 max-w-3xl space-y-4">
      <h2 className="text-xl font-bold text-[#1F2C3F]">Certificats finisher</h2>
      <p className="text-sm text-stone-600">Importez le ZIP préparé dans Trail Master Hub. Les certificats d’une même course et d’un même dossard sont remplacés.</p>
      <p className="text-sm font-medium">{published === null ? "Nombre de certificats indisponible." : `${published} certificat(s) publié(s).`}</p>
      <input type="file" accept=".zip,application/zip" disabled={busy} onChange={(e) => setFile(e.target.files?.[0] || null)} />
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={!file || busy} onClick={importer} className="bg-[#1F2C3F] text-white px-6 py-2 rounded-full font-medium disabled:opacity-50">
          Importer les certificats
        </button>
        <button type="button" disabled={busy || published === null || published === 0} onClick={reinitialiser} className="border border-red-700 text-red-700 px-6 py-2 rounded-full font-medium disabled:opacity-50">
          Réinitialiser les certificats
        </button>
        {importing && <button type="button" disabled={cancelling} onClick={() => { cancel.current = true; setCancelling(true); setMessage("Annulation demandée ; les envois en cours se terminent…"); }} className="border border-stone-400 px-6 py-2 rounded-full disabled:opacity-50">Annuler l’import</button>}
      </div>
      {total > 0 && <div>
        <progress className="w-full" value={done} max={total} aria-label="Progression de l’import des certificats" />
        <p className="text-sm">{done} / {total} certificats importés — {Math.round(done / total * 100)} %</p>
        {activeFiles.length > 0 && <p className="text-sm text-stone-600">En cours : {activeFiles.join(", ")}</p>}
      </div>}
      {message && <p role="status" className="text-sm text-stone-700">{message}</p>}
    </div>
  );
}
