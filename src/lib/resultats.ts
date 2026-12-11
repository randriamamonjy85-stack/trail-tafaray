import { normaliserNom } from "@/lib/certificats";

export type ResultatFinisher = {
  id: string;
  dossard: string;
  nom: string;
  prenom: string;
  course: string;
  categorie: string;
  sexe: "H" | "F" | null;
  temps: string;
  rang_scratch: number | null;
  rang_sexe: number | null;
  rang_cat: number | null;
  url: string;
};

export function filtrerResultats(
  rows: ResultatFinisher[],
  filters: { course: string; sexe: string; categorie: string; recherche: string; podiums: boolean }
) {
  const search = normaliserNom(filters.recherche);
  return rows.filter((row) => {
    if (filters.course && row.course !== filters.course) return false;
    if (filters.sexe && row.sexe !== filters.sexe) return false;
    if (filters.categorie && row.categorie !== filters.categorie) return false;
    if (filters.podiums && !((row.rang_scratch !== null && row.rang_scratch >= 1 && row.rang_scratch <= 3) ||
      (row.rang_cat !== null && row.rang_cat >= 1 && row.rang_cat <= 3))) return false;
    if (!search) return true;
    return [row.dossard, row.nom, row.prenom, `${row.prenom} ${row.nom}`, `${row.nom} ${row.prenom}`]
      .some((value) => normaliserNom(value).includes(search));
  }).sort((a, b) => a.course.localeCompare(b.course, "fr") ||
    (a.rang_scratch ?? Number.MAX_SAFE_INTEGER) - (b.rang_scratch ?? Number.MAX_SAFE_INTEGER) ||
    a.nom.localeCompare(b.nom, "fr") || a.prenom.localeCompare(b.prenom, "fr"));
}
