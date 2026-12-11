import { describe, expect, it } from "vitest";
import { messagePour, nomFichier, type ResultatCertificat } from "./PartageCertificat";

const resultat: ResultatCertificat = {
  dossard: "12",
  nom: "RABE",
  prenom: "Aina",
  course: "Trail Découverte",
  temps: "01:25:30",
  rang_scratch: 2,
  url: "https://example.test/signed.pdf?token=secret",
};

describe("partage du certificat", () => {
  it("prépare un message public sans exposer le lien signé", () => {
    expect(messagePour(resultat)).toBe("Finisher du Trail Découverte — Trail Tafaray ! Temps : 01:25:30 | Classement : 2. Retrouvez tous les résultats et certificats sur https://trailtafaray.mg #TrailTafaray");
    expect(messagePour(resultat)).not.toContain(resultat.url);
    expect(messagePour({ ...resultat, temps: null, rang_scratch: null })).toContain("Temps : non disponible | Classement : non disponible");
  });

  it("assainit le dossard dans les noms de fichier mobile et ordinateur", () => {
    expect(nomFichier("../12 A", true)).toBe("certificat-trail-tafaray-12-A.png");
    expect(nomFichier("../12 A", false)).toBe("certificat-12-A.png");
    expect(nomFichier("...", false)).toBe("certificat-dossard.png");
  });
});
