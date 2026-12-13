import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ResultatsTable from "../../app/resultats/ResultatsTable";
import { detecterSexe, estParticipante, filtrerResultats, type ResultatFinisher } from "../resultats";

function resultat(id: string, sexe: ResultatFinisher["sexe"], categorie: string): ResultatFinisher {
  return { id, sexe, categorie, dossard: id, nom: "RABE", prenom: "Aina", nationalite: "MDG", course: "Trail", temps: "", rang_scratch: null, rang_sexe: null, rang_cat: null };
}

describe("filtre de sexe des résultats", () => {
  it("utilise le sexe indiqué avant la catégorie et reconnaît M comme masculin", () => {
    expect(detecterSexe(resultat("1", "F", "SEH"))).toBe("F");
    expect(detecterSexe(resultat("2", "H", "SEF"))).toBe("H");
    expect(detecterSexe(resultat("3", "M", "SEF"))).toBe("H");
    expect(estParticipante(resultat("3", "M", "SEF"))).toBe(false);
  });

  it("déduit le sexe des catégories lorsque le champ est absent ou vide", () => {
    const femmes = ["SEF", "M1F", "M3F", "EAF", "ZTF", "HCF"].map((categorie, i) => resultat(`F${i}`, null, categorie));
    const hommes = ["M0H", "ESH", "M2H", "SEH", "EAG", "ZTH", "HCH"].map((categorie, i) => resultat(`H${i}`, "", categorie));
    const inconnu = resultat("X", null, "Autre");
    const rows = [...femmes, ...hommes, inconnu];
    const filters = { course: "", sexe: "", categorie: "", recherche: "" };
    expect(filtrerResultats(rows, { ...filters, sexe: "F" }).map((row) => row.id).sort()).toEqual(femmes.map((row) => row.id).sort());
    expect(filtrerResultats(rows, { ...filters, sexe: "H" }).map((row) => row.id).sort()).toEqual(hommes.map((row) => row.id).sort());
    expect(femmes.every(estParticipante)).toBe(true);
    expect(hommes.some(estParticipante)).toBe(false);
    expect(detecterSexe(inconnu)).toBeNull();
  });

  it("affiche les participantes en rose et les trois rangs du podium dans leurs badges", () => {
    const femme = { ...resultat("1", null, "SEF"), rang_scratch: 1, rang_sexe: 2, rang_cat: 3 };
    const homme = { ...resultat("2", "M", "SEH"), rang_scratch: 4 };
    const html = renderToStaticMarkup(createElement(ResultatsTable, { resultats: [femme, homme] }));
    const rows = html.match(/<tr class="border-t[^"]*"[^>]*>.*?<\/tr>/g) ?? [];
    expect(rows).toHaveLength(2);
    expect(rows[0]).toContain("bg-pink-50/40 text-pink-600");
    expect(rows[0]?.match(/<td /g)).toHaveLength(9);
    expect(rows[0]).toContain("border-[#d97706] bg-[#fffbeb] text-[#b45309]");
    expect(rows[0]).toContain("border-[#94a3b8] bg-[#f8fafc] text-[#334155]");
    expect(rows[0]).toContain("border-[#c2410c] bg-[#fff7ed] text-[#9a3412]");
    expect(rows[1]).not.toContain("bg-pink-50/40");
  });

  it("place le drapeau entre participant et course et affiche les codes inconnus", () => {
    const known = { ...resultat("1", "F", "SEF"), nationalite: "FRA" };
    const unknown = { ...resultat("2", "H", "SEH"), nationalite: "XYZ" };
    const html = renderToStaticMarkup(createElement(ResultatsTable, { resultats: [known, unknown] }));
    expect(html.indexOf(">Participant</th>")).toBeLessThan(html.indexOf(">Nat.</th>"));
    expect(html.indexOf(">Nat.</th>")).toBeLessThan(html.indexOf(">Course</th>"));
    expect(html).toMatch(/title="FRA"[^>]*>.*?<svg/);
    expect(html).toContain('title="XYZ"');
    expect(html).toContain(">XYZ</span>");
  });
});
