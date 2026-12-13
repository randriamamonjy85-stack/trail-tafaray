"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { estParticipante, filtrerResultats, type ResultatFinisher } from "@/lib/resultats";
import { sanitizeSearch } from "@/lib/sanitize";
import Drapeau from "./Drapeau";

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
  const [filtresOuverts, setFiltresOuverts] = useState(false);
  const regionRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLTableSectionElement>(null);
  const courses = useMemo(() => [...new Set(resultats.map((r) => r.course).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr")), [resultats]);
  const categories = useMemo(() => [...new Set(resultats.map((r) => r.categorie).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr")), [resultats]);
  const rows = useMemo(() => {
    const clean = sanitizeSearch(recherche);
    return clean === null ? [] : filtrerResultats(resultats, { course, sexe, categorie, recherche: clean });
  }, [resultats, course, sexe, categorie, recherche]);
  const nombreFiltres = [course, sexe, categorie, recherche.trim()].filter(Boolean).length;

  useEffect(() => {
    const region = regionRef.current;
    const head = headRef.current;
    if (!region || !head) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      if (window.innerWidth >= 1024) {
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
  }, [rows, filtresOuverts]);

  return (
    <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8 py-4">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h1 className="text-3xl font-bold text-[#1F2C3F]">Résultats</h1>
        <button
          type="button"
          aria-expanded={filtresOuverts}
          aria-controls="filtres-resultats"
          onClick={() => setFiltresOuverts((ouvert) => !ouvert)}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500"
        >
          <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 5h16l-6.5 7.5v5L10.5 19v-6.5L4 5Z" />
          </svg>
          Filtres
          {nombreFiltres > 0 && <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-slate-800 px-1 text-xs text-white" aria-label={`${nombreFiltres} filtre(s) actif(s)`}>{nombreFiltres}</span>}
        </button>
      </div>
      <div id="filtres-resultats" hidden={!filtresOuverts} className="rounded-2xl border border-stone-200 bg-white p-3 mb-2">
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
            <input type="search" maxLength={60} aria-invalid={sanitizeSearch(recherche) === null} className={`${inputClass} mt-1`} placeholder="Nom, prénom ou dossard" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
            {sanitizeSearch(recherche) === null && <span role="alert" className="mt-1 block text-red-700">Caractères spéciaux interdits dans la recherche.</span>}
          </label>
        </div>
        {nombreFiltres > 0 && (
          <div className="mt-3 flex justify-end">
            <button type="button" onClick={() => { setCourse(""); setSexe(""); setCategorie(""); setRecherche(""); }} className="text-xs font-medium text-slate-600 underline underline-offset-2 hover:text-slate-900">
              Réinitialiser
            </button>
          </div>
        )}
      </div>
      <p className="mb-1 text-xs text-stone-500">{rows.length} résultat(s)</p>
      <p className="mb-1 text-xs text-stone-500 lg:hidden">Faites défiler le tableau horizontalement pour voir toutes les colonnes.</p>
      <div ref={regionRef} role="region" aria-label="Classement, défilement du tableau" tabIndex={0} className="overflow-x-auto lg:overflow-visible overscroll-x-contain bg-white rounded-2xl border border-stone-200">
        <table className="w-full min-w-[918px] table-fixed border-collapse text-[13px] leading-[16px] text-left">
          <colgroup>
            <col className="w-[64px]" /><col className="w-[80px]" /><col className="w-auto" /><col className="w-[64px]" /><col className="w-[150px]" />
            <col className="w-[85px]" /><col className="w-[95px]" /><col className="w-[85px]" /><col className="w-[85px]" />
          </colgroup>
          <thead ref={headRef} className="text-stone-700">
            <tr>{["Rang", "Dossard", "Participant", "Nat.", "Course", "Catégorie", "Temps", "Rang H/F", "Rang Cat."].map((label) => <th key={label} scope="col" className={`sticky top-0 lg:top-[73px] z-30 whitespace-nowrap bg-[#f8fafc] shadow-[0_1px_0_#e2e8f0] [transform:translateY(var(--mobile-sticky-offset,0px))] lg:[transform:none] px-[3px] sm:px-[6px] py-[7px] ${label === "Nat." ? "text-center" : ""}`}>{label}</th>)}</tr>
          </thead>
          <tbody>
            {rows.length === 0 ? <tr><td colSpan={9} className="p-8 text-center text-stone-500">Aucun résultat trouvé.</td></tr> : rows.map((r) => {
              const participante = estParticipante(r);
              return <tr key={r.id} className={`border-t border-stone-100 ${participante ? "bg-pink-50/40 text-pink-600 hover:bg-pink-50" : "hover:bg-stone-50"}`}>
                <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px]"><div className="truncate" title={r.rang_scratch?.toString()}><Rang value={r.rang_scratch} participante={participante} /></div></td>
                <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px]"><span title={r.dossard} className="block truncate">{r.dossard}</span></td>
                <td className={`[overflow-wrap:anywhere] px-[3px] sm:px-[10px] py-[7px] font-medium ${participante ? "" : "text-[#0f172a]"}`}><strong className="font-bold">{r.nom.toUpperCase()}</strong> {r.prenom}</td>
                <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px] text-center"><Drapeau nationalite={r.nationalite} /></td>
                <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px]"><span title={r.course} className="block truncate">{r.course}</span></td>
                <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px]"><span title={r.categorie} className="block truncate">{r.categorie || "—"}</span></td>
                <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px] font-mono"><span title={r.temps} className="block truncate">{r.temps || "—"}</span></td>
                <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px]"><div className="truncate" title={r.rang_sexe?.toString()}><Rang value={r.rang_sexe} participante={participante} /></div></td>
                <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px]"><div className="truncate" title={r.rang_cat?.toString()}><Rang value={r.rang_cat} participante={participante} /></div></td>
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
