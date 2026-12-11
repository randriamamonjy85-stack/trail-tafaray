import { describe, expect, it } from "vitest";
import { filtrerResultats, type ResultatFinisher } from "@/lib/resultats";
import { cleCertificat } from "@/lib/certificats";

const row = (values: Partial<ResultatFinisher>): ResultatFinisher => ({
  id: "1", dossard: "10", nom: "RABÉ", prenom: "Aina", course: "Trail",
  categorie: "SEF", sexe: "F", temps: "01:25:00", rang_scratch: 7,
  rang_sexe: 2, rang_cat: 1, url: "https://example.test/1.pdf", ...values,
});
const filters = { course: "", sexe: "", categorie: "", recherche: "", podiums: false };
const results = [
  row({}),
  row({ id: "2", dossard: "11", sexe: "H", categorie: "SEH", rang_scratch: 2, rang_cat: 8 }),
  row({ id: "3", dossard: "12", sexe: null, course: "VTT", categorie: "VTT", rang_scratch: 5, rang_cat: 5 }),
];

describe("classements des certificats", () => {
  it("filtre la course, le sexe et la catégorie sans déduire le sexe inconnu", () => {
    expect(filtrerResultats(results, { ...filters, sexe: "F", course: "Trail", categorie: "SEF" }).map((r) => r.id)).toEqual(["1"]);
    expect(filtrerResultats(results, { ...filters, sexe: "H", course: "VTT" })).toEqual([]);
    expect(filtrerResultats(results, { ...filters, course: "VTT" }).map((r) => r.id)).toEqual(["3"]);
  });
  it("recherche sans accents et retient les podiums scratch ou catégorie", () => {
    expect(filtrerResultats(results, { ...filters, recherche: "aina rabe" })).toHaveLength(3);
    expect(filtrerResultats(results, { ...filters, recherche: "11" }).map((r) => r.id)).toEqual(["2"]);
    expect(filtrerResultats(results, { ...filters, podiums: true }).map((r) => r.id)).toEqual(["2", "1"]);
  });
  it("identifie les reprises par course et dossard normalisés", () => {
    expect(cleCertificat(" Trail ", " 12 ")).toBe(cleCertificat("Trail", "12"));
    expect(cleCertificat("VTT", "12")).not.toBe(cleCertificat("Trail", "12"));
  });
});
