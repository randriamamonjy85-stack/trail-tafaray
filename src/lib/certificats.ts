export type CertificatIndex = {
  dossard: string;
  nom: string;
  prenom: string;
  course: string;
  categorie: string;
  sexe?: string | null;
  nationalite?: string | null;
  nationality?: string | null;
  pays?: string | null;
  nat?: string | null;
  temps: string;
  rang_scratch: number | null;
  rang_sexe: number | null;
  rang_cat: number | null;
  fichier_pdf: string;
};

const nationalites: Record<string, string> = {
  madagascar: "MDG", malgache: "MDG", malagasy: "MDG",
  france: "FRA", francais: "FRA", francaise: "FRA",
  reunion: "REU", "la reunion": "REU", reunionnais: "REU", reunionnaise: "REU",
  maurice: "MUS", mauritius: "MUS", mauricien: "MUS", mauricienne: "MUS",
  "afrique du sud": "ZAF", "south africa": "ZAF",
  italie: "ITA", italy: "ITA", italien: "ITA", italienne: "ITA",
  "royaume uni": "GBR", "united kingdom": "GBR",
  "etats unis": "USA", "united states": "USA",
  canada: "CAN", canadien: "CAN", canadienne: "CAN",
  allemagne: "DEU", germany: "DEU", suisse: "CHE", switzerland: "CHE",
  belgique: "BEL", belgium: "BEL", belge: "BEL",
};

export function normaliserNationalite(...values: unknown[]): string | null {
  for (const value of values) {
    if (value == null || (typeof value === "string" && !value.trim())) continue;
    if (typeof value !== "string") return null;
    const text = value.trim();
    if (/^[a-z]{2,3}$/i.test(text)) return text.toUpperCase();
    const key = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[-']/g, " ").replace(/\s+/g, " ");
    return nationalites[key] ?? null;
  }
  return "MDG";
}

export function cleCertificat(course: string, dossard: string) {
  return JSON.stringify([course.trim(), dossard.trim()]);
}

export function normaliserNom(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().trim().replace(/\s+/g, " ");
}
