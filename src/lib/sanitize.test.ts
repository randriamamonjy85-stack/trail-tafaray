import { describe, expect, it } from "vitest";
import { sanitizeSearch, sanitizeText } from "./sanitize";

describe("validation des textes", () => {
  it("retire les balises et caractères de contrôle sans modifier les accents", () => {
    expect(sanitizeText(" <b>Élodie</b>\u0000 Rabe ", 80)).toBe("Élodie Rabe");
  });

  it("refuse les valeurs trop longues ou non textuelles sans les tronquer", () => {
    expect(sanitizeText("x".repeat(81), 80)).toBeNull();
    expect(sanitizeText({ nom: "Rabe" }, 80)).toBeNull();
  });

  it("refuse tous les caractères interdits dans les recherches", () => {
    for (const char of ["<", ">", "{", "}", ";", "$", "\\", "`"]) {
      expect(sanitizeSearch(`Rabe${char}`)).toBeNull();
    }
    expect(sanitizeSearch("x".repeat(61))).toBeNull();
    expect(sanitizeSearch(" Élodie-Rabe ")).toBe("Élodie-Rabe");
  });
});
