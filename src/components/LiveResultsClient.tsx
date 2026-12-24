"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { decalageEntete } from "@/app/resultats/ResultatsTable";
import Drapeau from "@/app/resultats/Drapeau";
import { normaliserNationalite, normaliserNom } from "@/lib/certificats";
import { sanitizeSearch } from "@/lib/sanitize";

const INTERVALLE_MS = 15000;
const inputClass = "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800 h-10";

export type CoureurLive = {
  dossard: string;
  nom: string;
  prenom: string;
  nationalite?: string | null;
  course: string;
  categorie: string;
  sexe?: string | null;
  temps?: string | null;
  tempsEcoule?: string | null;
  allure?: string | null;
  rang_scratch?: number | null;
  rang_sexe?: number | null;
  rang_cat?: number | null;
  depart?: string | null;
};

type DonneesLive = {
  evenement: string;
  arrives: CoureurLive[];
  enCourse: CoureurLive[];
  enCourseFournis: boolean;
};

export function sexeCoureur(row: Pick<CoureurLive, "sexe" | "categorie">): "H" | "F" | null {
  const sexe = row.sexe?.trim().toUpperCase();
  if (sexe === "F") return "F";
  if (sexe === "H" || sexe === "M") return "H";
  const categorie = row.categorie?.trim() ?? "";
  if (/F$/i.test(categorie)) return "F";
  if (/[HG]$/i.test(categorie)) return "H";
  return null;
}

function estCoureuse(row: Pick<CoureurLive, "sexe" | "categorie">) {
  return sexeCoureur(row) === "F";
}

function estCoureurValide(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function texte(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function normaliserCoureurs(list: unknown): CoureurLive[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter(estCoureurValide)
    .map((row) => ({
      dossard: texte(row.dossard),
      nom: texte(row.nom),
      prenom: texte(row.prenom),
      nationalite: typeof row.nationalite === "string" ? row.nationalite : null,
      course: texte(row.course),
      categorie: texte(row.categorie),
      sexe: typeof row.sexe === "string" ? row.sexe : null,
      temps: typeof row.temps === "string" && row.temps.trim() ? row.temps : null,
      tempsEcoule: typeof row.tempsEcoule === "string" && row.tempsEcoule.trim() ? row.tempsEcoule : null,
      allure: typeof row.allure === "string" && row.allure.trim() ? row.allure : null,
      rang_scratch: typeof row.rang_scratch === "number" ? row.rang_scratch : null,
      rang_sexe: typeof row.rang_sexe === "number" ? row.rang_sexe : null,
      rang_cat: typeof row.rang_cat === "number" ? row.rang_cat : null,
      depart: typeof row.depart === "string" && row.depart.trim() ? row.depart : null,
    }))
    .filter((row) => row.dossard || row.nom || row.prenom);
}

/** Accepte { event, arrives, enCourse }, { event, resultats } ou un tableau plat. */
export function normaliserDonnees(json: unknown): DonneesLive {
  if (Array.isArray(json)) {
    const coureurs = normaliserCoureurs(json);
    return {
      evenement: "",
      arrives: coureurs.filter((c) => c.temps),
      enCourse: coureurs.filter((c) => !c.temps),
      enCourseFournis: true,
    };
  }
  if (!estCoureurValide(json)) {
    return { evenement: "", arrives: [], enCourse: [], enCourseFournis: false };
  }
  const evenement = texte(json.event);
  if (Array.isArray(json.enCourse)) {
    const arrives = normaliserCoureurs(json.arrives).filter((c) => c.temps);
    const enCourse = normaliserCoureurs(json.enCourse);
    return { evenement, arrives, enCourse, enCourseFournis: true };
  }
  if (Array.isArray(json.resultats)) {
    const coureurs = normaliserCoureurs(json.resultats);
    return {
      evenement,
      arrives: coureurs.filter((c) => c.temps),
      enCourse: coureurs.filter((c) => !c.temps),
      enCourseFournis: true,
    };
  }
  return {
    evenement,
    arrives: normaliserCoureurs(json.arrives).filter((c) => c.temps),
    enCourse: [],
    enCourseFournis: false,
  };
}

export function formaterDuree(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function correspond(coureur: CoureurLive, rechercheNormalisee: string): boolean {
  if (!rechercheNormalisee) return true;
  return [coureur.dossard, coureur.nom, coureur.prenom, `${coureur.prenom} ${coureur.nom}`, `${coureur.nom} ${coureur.prenom}`]
    .some((value) => normaliserNom(value).includes(rechercheNormalisee));
}

function trier(coureurs: CoureurLive[]): CoureurLive[] {
  return [...coureurs].sort((a, b) =>
    a.course.localeCompare(b.course, "fr") ||
    (a.rang_scratch ?? Number.MAX_SAFE_INTEGER) - (b.rang_scratch ?? Number.MAX_SAFE_INTEGER) ||
    a.nom.localeCompare(b.nom, "fr") ||
    a.prenom.localeCompare(b.prenom, "fr")
  );
}

export default function LiveResultsClient() {
  const [donnees, setDonnees] = useState<DonneesLive | null>(null);
  const [recherche, setRecherche] = useState("");
  const [course, setCourse] = useState("");
  const [sexe, setSexe] = useState("");
  const [filtresOuverts, setFiltresOuverts] = useState(false);
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const [derniereMaj, setDerniereMaj] = useState<Date | null>(null);

  const regionRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLTableSectionElement>(null);

  const charger = useCallback(async () => {
    try {
      const reponse = await fetch("/api/live-results", { cache: "no-store" });
      if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
      const json: unknown = await reponse.json();
      setDonnees(normaliserDonnees(json));
      setDerniereMaj(new Date());
    } catch {
      // erreurs already handled; no UI display for error state
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    charger();
    const timer = setInterval(charger, INTERVALLE_MS);
    return () => clearInterval(timer);
  }, [charger]);

  const arrives = useMemo(() => (donnees ? trier(donnees.arrives) : []), [donnees]);
  const enCourse = useMemo(() => (donnees ? donnees.enCourse : []), [donnees]);
  const courses = useMemo(
    () => [...new Set(arrives.map((r) => r.course).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr")),
    [arrives]
  );

  const recherchePropre = sanitizeSearch(recherche);
  const rechercheNormalisee = recherchePropre ? normaliserNom(recherchePropre) : "";

  const arrivesFiltres = useMemo(() => {
    if (recherchePropre === null) return [];
    return arrives.filter(
      (r) =>
        (!course || r.course === course) &&
        (!sexe || sexeCoureur(r) === sexe) &&
        correspond(r, rechercheNormalisee)
    );
  }, [arrives, course, sexe, recherchePropre, rechercheNormalisee]);

  const enCourseFiltres = useMemo(() => {
    if (!rechercheNormalisee || recherchePropre === null) return [];
    return enCourse.filter(
      (r) =>
        (!course || r.course === course) &&
        (!sexe || sexeCoureur(r) === sexe) &&
        correspond(r, rechercheNormalisee)
    );
  }, [enCourse, course, sexe, recherchePropre, rechercheNormalisee]);

  const enCoursePresent = donnees?.enCourseFournis ?? false;
  const nombreFiltres = [course, sexe, recherche.trim()].filter(Boolean).length;
  const panneauVisible = recherche.trim() !== "" && enCoursePresent && enCourseFiltres.length > 0 && arrivesFiltres.length === 0;

  useEffect(() => {
    if (!panneauVisible) return;
    const tick = setInterval(() => setMaintenant(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [panneauVisible]);

  // Effet sticky header (identique à ResultatsTable)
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
      region.style.setProperty(
        "--mobile-sticky-offset",
        `${decalageEntete(top, region.clientHeight, head.offsetHeight)}px`
      );
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    update();
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [arrivesFiltres, filtresOuverts]);

  function tempsEcouleDu(coureur: CoureurLive): string {
    if (coureur.tempsEcoule) return coureur.tempsEcoule;
    if (coureur.depart) {
      const debut = Date.parse(coureur.depart);
      if (!Number.isNaN(debut)) return formaterDuree(maintenant - debut);
    }
    return "—";
  }

  const titre = donnees?.evenement || "Résultats en direct";

  return (
    <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8 py-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold text-[#1F2C3F]">{titre}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-stone-500">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2 py-0.5 font-medium text-red-700">
              <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse" aria-hidden="true" />
              Direct
            </span>
            Actualisation auto (15s)
            <span className="font-semibold text-stone-700">
              {arrives.length} arrivé{arrives.length > 1 ? "s" : ""}
            </span>
            {derniereMaj && (
              <span
                className="hidden sm:inline text-stone-400"
                title={`Dernière actualisation : ${derniereMaj.toLocaleTimeString("fr-FR")}`}
              >
                • Mis à jour à {derniereMaj.toLocaleTimeString("fr-FR")}
              </span>
            )}
          </p>
        </div>
        <button
          type="button"
          aria-expanded={filtresOuverts}
          aria-controls="filtres-live"
          onClick={() => setFiltresOuverts((ouvert) => !ouvert)}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500"
        >
          <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 5h16l-6.5 7.5v5L10.5 19v-6.5L4 5Z" />
          </svg>
          Filtres
          {nombreFiltres > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-slate-800 px-1 text-xs text-white" aria-label={`${nombreFiltres} filtre(s) actif(s)`}>
              {nombreFiltres}
            </span>
          )}
        </button>
      </div>

      {/* Recherche rapide compacte (toujours visible) */}
      <div className="mb-2 max-w-xl">
        <input
          type="search"
          maxLength={60}
          aria-invalid={recherchePropre === null}
          className={`${inputClass}`}
          placeholder="N° de dossard ou nom"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
        />
        {recherchePropre === null && (
          <span role="alert" className="mt-1 block text-red-700">
            Caractères spéciaux interdits dans la recherche.
          </span>
        )}
      </div>

      {/* Panneau filtres repliable */}
      <div
        id="filtres-live"
        hidden={!filtresOuverts}
        className="rounded-2xl border border-stone-200 bg-white p-3 mb-2"
      >
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs font-semibold text-stone-600">
            Course
            <select
              className={`${inputClass}`}
              value={course}
              onChange={(e) => setCourse(e.target.value)}
            >
              <option value="">Toutes</option>
              {courses.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold text-stone-600">
            Sexe
            <select
              className={`${inputClass}`}
              value={sexe}
              onChange={(e) => setSexe(e.target.value)}
            >
              <option value="">Tous</option>
              <option value="H">Hommes</option>
              <option value="F">Femmes</option>
            </select>
          </label>
        </div>
        {nombreFiltres > 0 && (
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={() => {
                setCourse("");
                setSexe("");
                setRecherche("");
              }}
              className="text-xs font-medium text-slate-600 underline underline-offset-2 hover:text-slate-900"
            >
              Réinitialiser
            </button>
          </div>
        )}
      </div>

      <p className="mb-1 text-xs text-stone-500">{arrivesFiltres.length} arrivé{arrivesFiltres.length > 1 ? "s" : ""} affiché{arrivesFiltres.length > 1 ? "s" : ""}</p>
      <p className="mb-1 text-xs text-stone-500 lg:hidden">Faites défiler le tableau horizontalement pour voir toutes les colonnes.</p>

      <div
        ref={regionRef}
        role="region"
        aria-label="Classement en direct, défilement du tableau"
        tabIndex={0}
        className="overflow-x-auto lg:overflow-visible overscroll-x-contain bg-white rounded-2xl border border-stone-200"
      >
        <table className="w-full min-w-[1003px] table-fixed border-collapse text-[13px] leading-[16px] text-left">
          <colgroup>
            <col className="w-[64px]" /><col className="w-[80px]" /><col className="w-auto" /><col className="w-[64px]" /><col className="w-[150px]" />
            <col className="w-[85px]" /><col className="w-[95px]" /><col className="w-[85px]" /><col className="w-[85px]" /><col className="w-[85px]" />
          </colgroup>
          <thead ref={headRef} className="text-stone-700">
            <tr>
              {["Rang", "Dossard", "Participant", "Nat.", "Course", "Catégorie", "Temps", "Allure", "Rang H/F", "Rang Cat."].map((label) => (
                <th
                  key={label}
                  scope="col"
                  className={`sticky top-0 lg:top-[73px] z-30 whitespace-nowrap bg-[#f8fafc] shadow-[0_1px_0_#e2e8f0] [transform:translateY(var(--mobile-sticky-offset,0px))] lg:[transform:none] px-[3px] sm:px-[6px] py-[7px] ${label === "Nat." ? "text-center" : ""}`}
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {arrivesFiltres.length === 0 ? (
              <tr>
                <td colSpan={10} className="p-8 text-center text-stone-500">
                  Aucun arrivé ne correspond à votre recherche.
                </td>
              </tr>
            ) : arrivesFiltres.map((r, index) => {
              const coureuse = estCoureuse(r);
              return (
                <tr
                  key={`${r.dossard}-${r.course}-${index}`}
                  className={`border-t border-stone-100 ${coureuse ? "bg-pink-50/40 text-pink-600 hover:bg-pink-50" : "hover:bg-stone-50"}`}
                >
                  <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px]">
                    <div className="truncate" title={r.rang_scratch?.toString()}>
                      <RangLive value={r.rang_scratch} coureuse={coureuse} />
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px]">
                    <span title={r.dossard} className="block truncate">{r.dossard}</span>
                  </td>
                  <td
                    className={[`[overflow-wrap:anywhere] px-[3px] sm:px-[10px] py-[7px] font-medium`, coureuse ? "" : "text-[#0f172a]"].join(" ")}
                  >
                    <strong className="font-bold">{r.nom.toUpperCase()}</strong> {r.prenom}
                  </td>
                  <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px] text-center">
                    <Drapeau nationalite={normaliserNationalite(r.nationalite) ?? ""} />
                  </td>
                  <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px]">
                    <span title={r.course} className="block truncate">{r.course}</span>
                  </td>
                  <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px]">
                    <span title={r.categorie} className="block truncate">{r.categorie || "—"}</span>
                  </td>
                  <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px] font-mono">
                    <span title={r.temps ?? ""} className="block truncate">{r.temps || "—"}</span>
                  </td>
                  <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px] font-mono">
                    <span title={r.allure ?? ""} className="block truncate">{r.allure || "—"}</span>
                  </td>
                  <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px]">
                    <div className="truncate" title={r.rang_sexe?.toString()}>
                      <RangLive value={r.rang_sexe} coureuse={coureuse} />
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-[3px] sm:px-[10px] py-[7px]">
                    <div className="truncate" title={r.rang_cat?.toString()}>
                      <RangLive value={r.rang_cat} coureuse={coureuse} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Encart En course */}
      {panneauVisible && (
        <div className="mt-2 rounded-2xl border border-amber-200 bg-[#fffbeb] p-3">
          <p className="mb-1 text-xs font-semibold text-[#92400e]">
            Coureur{enCourseFiltres.length > 1 ? "s" : ""} inscrit{enCourseFiltres.length > 1 ? "s" : ""} non encore arrivé{enCourseFiltres.length > 1 ? "s" : ""}
          </p>
          {enCourseFiltres.length > 0 && (
            <ul className="divide-y divide-amber-100">
              {enCourseFiltres.map((r, index) => (
                <li
                  key={`${r.dossard}-${r.course}-${index}`}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm"
                >
                  <span className="font-mono font-semibold text-stone-700">{r.dossard}</span>
                  <span className="font-medium text-[#0f172a]">
                    <strong className="font-bold">{r.nom.toUpperCase()}</strong> {r.prenom}
                  </span>
                  <span className="text-stone-500">{r.course}{r.categorie ? ` • ${r.categorie}` : ""}</span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-[#92400e]">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" aria-hidden="true" />
                    En course
                  </span>
                  <span className="ml-auto font-mono text-stone-700">
                    Temps écoulé : {tempsEcouleDu(r)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function RangLive({ value, coureuse }: { value: number | null | undefined; coureuse: boolean }) {
  const badge = value === 1 ? "border-[#d97706] bg-[#fffbeb] text-[#b45309]"
    : value === 2 ? "border-[#94a3b8] bg-[#f8fafc] text-[#334155]"
      : value === 3 ? "border-[#c2410c] bg-[#fff7ed] text-[#9a3412]"
        : "";
  const style = badge
    ? `inline-flex h-[20px] min-w-[20px] items-center justify-center rounded-full border-[1.5px] font-bold ${badge}`
    : coureuse ? "text-pink-600" : "text-[#64748b]";
  return <span className={`tabular-nums ${style}`}>{value ?? "—"}</span>;
}