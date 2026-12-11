export type CertificatIndex = {
  dossard: string;
  nom: string;
  prenom: string;
  course: string;
  categorie: string;
  temps: string;
  rang_scratch: number | null;
  rang_sexe: number | null;
  rang_cat: number | null;
  fichier_pdf: string;
};

export function normaliserNom(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().trim().replace(/\s+/g, " ");
}
