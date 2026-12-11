"use client";

import { useMemo, useState } from "react";
import { filtrerResultats, type ResultatFinisher } from "@/lib/resultats";

const inputClass = "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800";

export default function ResultatsTable({ resultats }: { resultats: ResultatFinisher[] }) {
  const [course, setCourse] = useState("");
  const [sexe, setSexe] = useState("");
  const [categorie, setCategorie] = useState("");
  const [recherche, setRecherche] = useState("");
  const [podiums, setPodiums] = useState(false);
  const courses = useMemo(() => [...new Set(resultats.map((r) => r.course).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr")), [resultats]);
  const categories = useMemo(() => [...new Set(resultats.map((r) => r.categorie).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr")), [resultats]);
  const rows = useMemo(() => filtrerResultats(resultats, { course, sexe, categorie, recherche, podiums }), [resultats, course, sexe, categorie, recherche, podiums]);
  const unknownSexe = resultats.some((r) => !r.sexe);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-4xl font-bold text-[#1F2C3F] mb-3">Résultats</h1>
      <p className="text-stone-600 mb-8">Classements officiels Trail Tafaray.</p>
      <div className="rounded-2xl border border-stone-200 bg-white p-4 mb-5 space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-semibold text-stone-600">Course
            <select className={`${inputClass} mt-1`} value={course} onChange={(e) => setCourse(e.target.value)}>
              <option value="">Toutes</option>{courses.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold text-stone-600">Sexe
            <select className={`${inputClass} mt-1`} value={sexe} onChange={(e) => setSexe(e.target.value)}>
              <option value="">Tous</option><option value="H">Hommes</option><option value="F">Femmes</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-stone-600">Catégorie
            <select className={`${inputClass} mt-1`} value={categorie} onChange={(e) => setCategorie(e.target.value)}>
              <option value="">Toutes</option>{categories.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold text-stone-600">Recherche
            <input type="search" className={`${inputClass} mt-1`} placeholder="Nom, prénom ou dossard" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
          </label>
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Mode de classement">
          <button type="button" aria-pressed={!podiums} onClick={() => setPodiums(false)} className={`rounded-full px-4 py-2 text-sm ${!podiums ? "bg-[#1F2C3F] text-white" : "bg-stone-100 text-stone-700"}`}>Classement complet</button>
          <button type="button" aria-pressed={podiums} onClick={() => setPodiums(true)} className={`rounded-full px-4 py-2 text-sm ${podiums ? "bg-[#1F2C3F] text-white" : "bg-stone-100 text-stone-700"}`}>Podiums (Top 3 scratch &amp; catégories)</button>
        </div>
        {unknownSexe && <p className="text-xs text-stone-500">Le sexe n&apos;est pas disponible pour certains certificats ; ils apparaissent uniquement avec le filtre « Tous ».</p>}
      </div>
      <p className="mb-3 text-sm text-stone-500">{rows.length} résultat(s)</p>
      <div className="overflow-auto max-h-[70vh] bg-white rounded-2xl border border-stone-200">
        <table className="w-full text-sm text-left whitespace-nowrap">
          <thead className="sticky top-0 z-10 bg-stone-100 text-stone-700">
            <tr>{["Rang", "Dossard", "Participant", "Course", "Catégorie", "Temps", "Rang H/F", "Rang Cat.", "Certificat"].map((label) => <th key={label} scope="col" className="px-4 py-3">{label}</th>)}</tr>
          </thead>
          <tbody>
            {rows.length === 0 ? <tr><td colSpan={9} className="p-8 text-center text-stone-500">Aucun résultat trouvé.</td></tr> : rows.map((r) => (
              <tr key={r.id} className="border-t border-stone-100 hover:bg-stone-50">
                <td className="px-4 py-3"><Rang value={r.rang_scratch} /></td>
                <td className="px-4 py-3">{r.dossard}</td>
                <td className="px-4 py-3 font-medium text-[#1F2C3F]">{r.prenom} {r.nom}</td>
                <td className="px-4 py-3">{r.course}</td>
                <td className="px-4 py-3">{r.categorie || "—"}</td>
                <td className="px-4 py-3 font-mono">{r.temps || "—"}</td>
                <td className="px-4 py-3"><Rang value={r.rang_sexe} /></td>
                <td className="px-4 py-3"><Rang value={r.rang_cat} /></td>
                <td className="px-4 py-3"><a href={r.url} target="_blank" rel="noopener noreferrer" className="text-[#A1532D] underline">Certificat</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Rang({ value }: { value: number | null }) {
  const colors: Record<number, string> = { 1: "bg-amber-100 text-amber-900", 2: "bg-slate-200 text-slate-800", 3: "bg-orange-100 text-orange-900" };
  return value !== null && colors[value]
    ? <span className={`inline-flex rounded-full px-2.5 py-1 font-bold ${colors[value]}`}>{value}</span>
    : <span>{value ?? "—"}</span>;
}
