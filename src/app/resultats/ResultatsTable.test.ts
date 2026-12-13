import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import ResultatsTable, { decalageEntete } from "./ResultatsTable";

it("utilise les mêmes colonnes pour les en-têtes et les lignes, sans décaler l’en-tête", () => {
  const html = renderToStaticMarkup(createElement(ResultatsTable, { resultats: [{
    id: "1", dossard: "12", nom: "RABE", prenom: "Aina", nationalite: "MDG", course: "Trail",
    categorie: "SEF", sexe: "F", temps: "00:53:00", rang_scratch: 1, rang_sexe: 1, rang_cat: 1,
  }] }));
  expect(html.match(/<table\b/g)).toHaveLength(1);
  expect(html.match(/<col class=/g)).toHaveLength(9);
  expect(html.match(/<th scope="col"/g)).toHaveLength(9);
  expect(html.match(/<td class=/g)).toHaveLength(9);
  expect(html).toContain("overflow-x-auto lg:overflow-visible");
  expect(html).not.toContain("max-h-");
  expect(html.match(/sticky top-0 lg:top-\[73px\] z-30/g)).toHaveLength(9);
});

it("maintient l’en-tête mobile sous la navigation et à l’intérieur du tableau", () => {
  expect(decalageEntete(150, 1000, 30)).toBe(0);
  expect(decalageEntete(-100, 1000, 30)).toBe(173);
  expect(decalageEntete(-2000, 1000, 30)).toBe(970);
  expect(decalageEntete(0, 20, 30)).toBe(0);
});
