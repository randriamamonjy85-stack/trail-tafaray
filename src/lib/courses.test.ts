import { describe, expect, it } from "vitest";
import { findActiveCourse, parseActiveCourses } from "./courses";
import { computeCategory } from "./categories-engine";

const courses = parseActiveCourses([
  { id: "id-1", nom: "Trail Découverte", slug: "decouverte", tarif: 0, type_epreuve: "RUN", tee_shirt: true },
  { id: "id-2", nom: "VTT Beka", slug: "vtt-beka", tarif: 60000, type_epreuve: "BIKE", tee_shirt: false },
]);

describe("courses actives", () => {
  it("préserve les tarifs et retrouve une course par id, slug ou nom normalisé", () => {
    expect(courses.map((course) => course.tarif)).toEqual([0, 60000]);
    expect(findActiveCourse(courses, "id-2")?.nom).toBe("VTT Beka");
    expect(findActiveCourse(courses, "VTT-BEKA")?.nom).toBe("VTT Beka");
    expect(findActiveCourse(courses, " trail   decouverte ")?.id).toBe("id-1");
    expect(findActiveCourse(courses, "course inconnue")).toBeUndefined();
  });

  it("ne choisit pas arbitrairement un nom normalisé ambigu", () => {
    const similar = [...courses, { ...courses[0], id: "id-3", nom: "Trail Decouverte" }];
    expect(findActiveCourse(similar, "TRAIL DECOUVERTE")).toBeUndefined();
    expect(findActiveCourse(similar, "Trail Découverte")?.id).toBe("id-1");
  });

  it("déduit la discipline d'une nouvelle course et respecte les règles autorisées", () => {
    const rules = [{
      discipline: "vtt", code_base: "SE", label_homme: "SEH", label_femme: "SEF",
      annee_naissance_min: 1980, annee_naissance_max: 2000, courses_autorisees: ["VTT Beka"],
    }];
    expect(computeCategory("01/01/1990", "Femme", "VTT Beka", rules, { typeEpreuve: "BIKE" })).toBe("SEF");
    expect(computeCategory("01/01/1990", "Femme", "Autre", rules, { typeEpreuve: "BIKE" })).toContain("Hors catégorie");
  });
});
