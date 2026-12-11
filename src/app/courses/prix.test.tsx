import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  courses: { data: [] as { id: string; nom: string; slug: string; tarif: number; distance: string }[] | null, error: null as object | null },
}));
vi.mock("@/lib/settings", () => ({
  getSettings: async () => ({ date_evenement: "2027-10-24", partenaires_visibles: false, inscriptions_ouvertes: true }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from(table: string) {
      const query = {
        select: () => query,
        eq: () => query,
        order: () => table === "courses" ? Promise.resolve(mocks.courses) : query,
        limit: async () => ({ data: [], error: null }),
      };
      return query;
    },
  }),
}));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("@/components/Countdown", () => ({ default: () => null }));
vi.mock("@/components/PartnersShowcase", () => ({ default: () => null }));

import Home from "../page";
import CoursesPage from "./page";

async function markup() {
  const [home, courses] = await Promise.all([Home(), CoursesPage()]);
  return [home, courses].map((page) => renderToStaticMarkup(page).replace(/<!--.*?-->/g, ""));
}

describe("affichage des courses", () => {
  beforeEach(() => {
    mocks.courses = { data: [{ id: "1", nom: "Trail Découverte", slug: "trail-decouverte", tarif: 0, distance: "12 KM" }], error: null };
  });

  it("affiche 0 Ar sur l'accueil et la liste", async () => {
    for (const html of await markup()) {
      expect(html).toContain("Trail Découverte");
      expect(html).toContain("0 Ar");
      expect(html).not.toContain("25 000 Ar");
    }
  });

  it("lie les inscriptions de chaque carte à l'identifiant de la course", async () => {
    mocks.courses.data = [{ id: "nouveau-id", nom: "VTT Beka", slug: "vtt-beka", tarif: 60000, distance: "31 KM" }];
    for (const html of await markup()) {
      expect(html).toContain("VTT Beka");
      expect(html).toContain("/inscription?course=nouveau-id");
    }
  });

  it("ne fait pas réapparaître les courses par défaut quand aucune n'est active", async () => {
    mocks.courses = { data: [], error: null };
    for (const html of await markup()) {
      expect(html).toContain("Aucune course active");
      expect(html).not.toContain("Trail Découverte");
    }
  });

  it("signale une erreur plutôt que d'afficher d'anciens prix", async () => {
    mocks.courses = { data: null, error: { message: "erreur réseau" } };
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const html of await markup()) {
      expect(html).toContain("momentanément indisponibles");
      expect(html).not.toContain("Trail Découverte");
    }
    log.mockRestore();
  });
});
