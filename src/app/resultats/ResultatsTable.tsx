"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { estParticipante, filtrerResultats, type ResultatFinisher } from "@/lib/resultats";

const inputClass = "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800";
const headerHeight = 73;

export function decalageEntete(tableTop: number, tableHeight: number, headHeight: number) {
  return Math.min(Math.max(0, headerHeight - tableTop), Math.max(0, tableHeight - headHeight));
}

export default function ResultatsTable({ resultats }: { resultats: ResultatFinisher[] }) {
  const [course, setCourse] = useState("");
  const [sexe, setSexe] = useState("");
  const [categorie, setCategorie] = useState("");
  const [recherche, setRecherche] = useState("");
  const regionRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLTableSectionElement>(null);
  const courses = useMemo(() => [...new Set(resultats.map((r) => r.course).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr")), [resultats]);
  const categories = useMemo(() => [...new Set(resultats.map((r) => r.categorie).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr")), [resultats]);
  const rows = useMemo(() => filtrerResultats(resultats, { course, sexe, categorie, recherche }), [resultats, course, sexe, categorie, recherche]);

  useEffect(() => {
    const region = regionRef.current;
    const head = headRef.current;
    if (!region || !head) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      if (window.innerWidth >= 768) {
        region.style.removeProperty("--mobile-sticky-offset");
        return;
      }
      const top = region.getBoundingClientRect().top + region.clientTop;
      region.style.setProperty("--mobile-sticky-offset", `${decalageEntete(top, region.clientHeight, head.offsetHeight)}px`);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    // Horizontal overflow creates a scroll container, so mobile sticky follows the page scroll.
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    update();
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [rows]);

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
      <p className="mb-1 text-xs text-stone-500 md:hidden">Faites défiler le tableau horizontalement pour voir toutes les colonnes.</p>
      <div ref={regionRef} role="region" aria-label="Classement, défilement du tableau" tabIndex={0} className="overflow-x-auto md:overflow-x-visible overscroll-x-contain bg-white rounded-2xl border border-stone-200">
        <table className="w-full min-w-[904px] table-fixed border-collapse text-[13px] leading-[16px] text-left">
          <colgroup>
            <col className="w-16" /><col className="w-24" /><col className="w-[200px]" /><col className="w-36" />
            <col className="w-24" /><col className="w-28" /><col className="w-24" /><col className="w-24" />
          </colgroup>
          <thead ref={headRef} className="text-stone-700">
            <tr>{["Rang", "Dossard", "Participant", "Course", "Catégorie", "Temps", "Rang H/F", "Rang Cat."].map((label) => <th key={label} scope="col" className="sticky top-0 md:top-[73px] z-20 whitespace-nowrap bg-[#f8fafc] shadow-[0_1px_0_#e2e8f0] [transform:translateY(var(--mobile-sticky-offset,0px))] md:[transform:none] px-[3px] sm:px-[10px] py-[7px]">{label}</th>)}</tr>
          </thead>
          <tbody>
            {rows.length === 0 ? <tr><td colSpan={8} className="p-8 text-center text-stone-500">Aucun résultat trouvé.</td></tr> : rows.map((r) => {
              const participante = estParticipante(r);
              return <tr key={r.id} className={`border-t border-stone-100 ${participante ? "bg-pink-50/40 text-pink-600 hover:bg-pink-50" : "hover:bg-stone-50"}`}>
                <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px]"><Rang value={r.rang_scratch} participante={participante} /></td>
                <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px]">{r.dossard}</td>
                <td className={`break-words px-[3px] sm:px-[10px] py-[7px] font-medium ${participante ? "" : "text-[#0f172a]"}`}>{r.prenom} {r.nom}</td>
                <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px]">{r.course}</td>
                <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px]">{r.categorie || "—"}</td>
                <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px] font-mono">{r.temps || "—"}</td>
                <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px]"><Rang value={r.rang_sexe} participante={participante} /></td>
                <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px]"><Rang value={r.rang_cat} participante={participante} /></td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Rang({ value, participante }: { value: number | null; participante: boolean }) {
  const badge = value === 1 ? "border-[#d97706] bg-[#fffbeb] text-[#b45309]"
    : value === 2 ? "border-[#94a3b8] bg-[#f8fafc] text-[#334155]"
      : value === 3 ? "border-[#c2410c] bg-[#fff7ed] text-[#9a3412]"
        : "";
  const style = badge
    ? `inline-flex h-[20px] min-w-[20px] items-center justify-center rounded-full border-[1.5px] font-bold ${badge}`
    : participante ? "text-pink-600" : "text-[#64748b]";
  return <span className={`tabular-nums ${style}`}>{value ?? "—"}</span>;
}
