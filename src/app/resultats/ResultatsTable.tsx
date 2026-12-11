"use client";

import { useMemo, useState } from "react";
import { filtrerResultats, type ResultatFinisher } from "@/lib/resultats";

const inputClass = "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800";

export default function ResultatsTable({ resultats }: { resultats: ResultatFinisher[] }) {
  const [course, setCourse] = useState("");
  const [sexe, setSexe] = useState("");
  const [categorie, setCategorie] = useState("");
  const [recherche, setRecherche] = useState("");
  const courses = useMemo(() => [...new Set(resultats.map((r) => r.course).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr")), [resultats]);
  const categories = useMemo(() => [...new Set(resultats.map((r) => r.categorie).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr")), [resultats]);
  const rows = useMemo(() => filtrerResultats(resultats, { course, sexe, categorie, recherche }), [resultats, course, sexe, categorie, recherche]);

  return (
    <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8 py-4">
      <h1 className="text-3xl font-bold text-[#1F2C3F] mb-2">Résultats</h1>
      <div className="rounded-2xl border border-stone-200 bg-white p-3 mb-2">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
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
      </div>
      <p className="mb-1 text-xs text-stone-500">{rows.length} résultat(s)</p>
      <div className="overflow-clip bg-white rounded-2xl border border-stone-200">
        <table className="w-full table-fixed text-[13px] leading-[16px] text-left [overflow-wrap:anywhere]">
          <colgroup>
            <col className="w-[6%]" /><col className="w-[8%]" /><col className="w-[21%]" /><col className="w-[18%]" />
            <col className="w-[11%]" /><col className="w-[12%]" /><col className="w-[12%]" /><col className="w-[12%]" />
          </colgroup>
          <thead className="sticky top-[72px] z-10 bg-stone-100 text-stone-700">
            <tr>{["Rang", "Dossard", "Participant", "Course", "Catégorie", "Temps", "Rang H/F", "Rang Cat."].map((label) => <th key={label} scope="col" className="px-[3px] sm:px-[10px] py-[7px]">{label}</th>)}</tr>
          </thead>
          <tbody>
            {rows.length === 0 ? <tr><td colSpan={8} className="p-8 text-center text-stone-500">Aucun résultat trouvé.</td></tr> : rows.map((r) => (
              <tr key={r.id} className="border-t border-stone-100 hover:bg-stone-50">
                <td className="px-[3px] sm:px-[10px] py-[7px]"><Rang value={r.rang_scratch} /></td>
                <td className="px-[3px] sm:px-[10px] py-[7px]">{r.dossard}</td>
                <td className="px-[3px] sm:px-[10px] py-[7px] font-medium text-[#1F2C3F]">{r.prenom} {r.nom}</td>
                <td className="px-[3px] sm:px-[10px] py-[7px]">{r.course}</td>
                <td className="px-[3px] sm:px-[10px] py-[7px]">{r.categorie || "—"}</td>
                <td className="px-[3px] sm:px-[10px] py-[7px] font-mono">{r.temps || "—"}</td>
                <td className="px-[3px] sm:px-[10px] py-[7px]"><Rang value={r.rang_sexe} /></td>
                <td className="px-[3px] sm:px-[10px] py-[7px]"><Rang value={r.rang_cat} /></td>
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
    ? <span className={`inline-flex rounded-full px-1 font-bold ${colors[value]}`}>{value}</span>
    : <span>{value ?? "—"}</span>;
}
