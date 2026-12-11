import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import ResultatsTable from "./ResultatsTable";

it("utilise les mêmes colonnes pour les en-têtes et les lignes, sans décaler l’en-tête", () => {
  const html = renderToStaticMarkup(createElement(ResultatsTable, { resultats: [{
    id: "1", dossard: "12", nom: "RABE", prenom: "Aina", course: "Trail",
    categorie: "SEF", sexe: "F", temps: "00:53:00", rang_scratch: 1, rang_sexe: 1, rang_cat: 1,
  }] }));
  expect(html.match(/<table\b/g)).toHaveLength(1);
  expect(html.match(/<col class=/g)).toHaveLength(8);
  expect(html.match(/<th scope="col"/g)).toHaveLength(8);
  expect(html.match(/<td class=/g)).toHaveLength(8);
  expect(html).toMatch(/max-h-\[[^\]]+\] overflow-auto/);
  expect(html.match(/sticky top-0 z-10/g)).toHaveLength(8);
  expect(html).not.toContain("top-[72px]");
});
