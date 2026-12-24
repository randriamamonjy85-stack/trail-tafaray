"use client";

import { useCallback, useEffect, useState } from "react";
import { publishedKeys } from "./useCertificatsImport";

function compterParCourse(rows: { course: string }[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(row.course, (counts.get(row.course) || 0) + 1);
  return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b, "fr"));
}

export default function ResultatsAdmin({ openCertificats, importing, visible }: { openCertificats: () => void; importing: boolean; visible: boolean }) {
  const [counts, setCounts] = useState<[string, number][] | null>(null);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const rows = await publishedKeys();
      setCounts(compterParCourse(rows));
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lecture des résultats impossible.");
    }
  }, []);

  useEffect(() => {
    let active = true;
    publishedKeys().then((rows) => {
      if (!active) return;
      setCounts(compterParCourse(rows));
      setError("");
    }).catch((e: unknown) => {
      if (active) setError(e instanceof Error ? e.message : "Lecture des résultats impossible.");
    });
    return () => { active = false; };
  }, [importing]);

  return (
    <div className="max-w-3xl space-y-4">
      <h2 className="text-xl font-bold text-[#1F2C3F]">Résultats publiés</h2>
      {!visible && <p className="text-sm text-amber-800">Les résultats sont masqués sur le site. Activez « Résultats visibles » dans Visibilité modules pour les publier.</p>}
      {error && <p role="alert" className="text-red-700 text-sm">{error}</p>}
      {!counts && !error && <p>Chargement…</p>}
      {counts && (counts.length ? <ul className="divide-y divide-stone-100 border rounded-xl">{counts.map(([course, count]) => (
        <li key={course} className="flex justify-between gap-4 p-3"><span>{course}</span><strong>{count} finisher(s)</strong></li>
      ))}</ul> : <p>Aucun résultat publié.</p>)}
      <div className="flex flex-wrap gap-4 text-sm">
        <a href="/resultats" target="_blank" rel="noopener noreferrer" className="text-[#A1532D] underline">Voir les résultats</a>
        <button type="button" onClick={openCertificats} className="text-[#A1532D] underline">Mettre à jour le pack</button>
        <button type="button" onClick={refresh} className="text-[#A1532D] underline">Actualiser</button>
        <button
          type="button"
          onClick={() => {
            if (!window.confirm("Voulez-vous vraiment réinitialiser les résultats Live ?")) return;
            fetch("/api/admin/live/reset", { method: "POST" })
              .then((r) => r.json())
              .then((d) => {
                if (d.ok) refresh();
                else alert(d.error || "Erreur");
              });
          }}
          className="bg-red-500 text-white px-3 py-1 rounded text-sm hover:bg-red-600"
        >
          Réinitialiser les résultats Live
        </button>
        <button
          type="button"
          onClick={() => {
            if (!window.confirm("Voulez-vous vraiment supprimer tous les résultats publiés ?")) return;
            fetch("/api/admin/resultats/reset", { method: "POST" })
              .then((r) => r.json())
              .then((d) => {
                if (d.ok) refresh();
                else alert(d.error || "Erreur");
              });
          }}
          className="bg-red-500 text-white px-3 py-1 rounded text-sm hover:bg-red-600"
        >
          Supprimer les résultats
        </button>
      </div>
    </div>
  );
}
