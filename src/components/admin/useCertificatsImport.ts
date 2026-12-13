"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import JSZip from "jszip";
import { cleCertificat, normaliserNationalite, type CertificatIndex } from "@/lib/certificats";
import { createClient } from "@/lib/supabase/client";

type PublishedKey = { id: string; course: string; dossard: string };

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
export async function publishedKeys(): Promise<PublishedKey[]> {
  const rows: PublishedKey[] = [];
  let after: string | null = null;
  do {
    const params = new URLSearchParams({ admin: "keys" });
    if (after) params.set("after", after);
    const response = await fetch(`/api/certificats?${params}`, { cache: "no-store" });
    const data: { rows: PublishedKey[]; next: string | null; error?: string } = await response.json();
    if (!response.ok) throw new Error(data.error || "Lecture des certificats publiés impossible.");
    rows.push(...data.rows);
    after = data.next;
  } while (after);
  return rows;
}

export function useCertificatsImport(enabled: boolean) {
  const [file, setFile] = useState<File | null>(null);
  const [resume, setResume] = useState(true);
  const [busy, setBusy] = useState(false);
  const [importing, setImporting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [done, setDone] = useState(0);
  const [skipped, setSkipped] = useState(0);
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
    if (!enabled) {
      cancel.current = true;
      return;
    }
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
  }, [enabled]);

  async function importer() {
    if (!file || busy) return;
    cancel.current = false;
    setBusy(true);
    setImporting(true);
    setCancelling(false);
    setDone(0);
    setSkipped(0);
    setTotal(0);
    setMessage("Lecture du ZIP et vérification de l’index…");
    let uploaded = 0;
    let ignored = 0;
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
          typeof row.fichier_pdf !== "string" || !/^certificats\/[^/\\\x00-\x1f]+\.pdf$/i.test(row.fichier_pdf) || !zip.file(row.fichier_pdf)) {
          throw new Error("L’index contient un certificat invalide ou un PDF absent.");
        }
        if (!normaliserNationalite(row.nationalite, row.nationality, row.pays, row.nat)) {
          throw new Error("Nationalité invalide pour le dossard " + row.dossard + " : indiquez un code pays ISO.");
        }
        const key = cleCertificat(row.course, row.dossard);
        if (seen.has(key)) throw new Error("Dossard en double pour une course : " + row.dossard);
        seen.add(key);
      }
      setTotal(rows.length);
      let pending = rows;
      if (resume && !cancel.current) {
        setMessage("Recherche des certificats déjà publiés…");
        const existing = new Set((await publishedKeys()).map((row) => cleCertificat(row.course, row.dossard)));
        pending = rows.filter((row) => !existing.has(cleCertificat(row.course, row.dossard)));
        ignored = rows.length - pending.length;
        setSkipped(ignored);
        setDone(ignored);
      }
      if (cancel.current) return;
      setMessage("");
      const storage = createClient().storage.from("certificats");
      let next = 0;
      async function worker() {
        while (!cancel.current && !failure && next < pending.length) {
          const row = pending[next++];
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
            const result = await api("POST", { action: "finish", path, metadata: row, resume });
            if (result.skipped) {
              ignored++;
              setSkipped(ignored);
            } else {
              uploaded++;
            }
            setDone(uploaded + ignored);
          } catch (error) {
            if (!failure) failure = `${name} : ${error instanceof Error ? error.message : "erreur inconnue"}`;
          } finally {
            setActiveFiles((current) => current.filter((entry) => entry !== name));
          }
        }
      }
      await Promise.all(Array.from({ length: Math.min(5, pending.length) }, () => worker()));
    } catch (error) {
      failure = error instanceof Error ? error.message : "erreur inconnue";
    } finally {
      try {
        await refreshCount();
      } catch (error) {
        failure += `${failure ? " " : ""}${error instanceof Error ? error.message : "Comptage impossible."}`;
      }
      const summary = `${uploaded} importé(s), ${ignored} déjà publié(s).`;
      setMessage(failure ? `Import interrompu : ${summary} ${failure}` : cancel.current ? `Import annulé : ${summary}` : `Import terminé : ${summary}`);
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

  function annuler() {
    cancel.current = true;
    setCancelling(true);
    setMessage("Annulation demandée ; les envois en cours se terminent…");
  }

  return { file, setFile, resume, setResume, busy, importing, cancelling, done, skipped, total, published, activeFiles, message, importer, reinitialiser, annuler };
}

export type CertificatsImport = ReturnType<typeof useCertificatsImport>;
