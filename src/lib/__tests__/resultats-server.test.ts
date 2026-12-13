import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rows: [] as { id: string; course: string }[], fail: false, fields: "" }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: (fields: string) => {
        mocks.fields = fields;
        return {
          order: () => {
            let after = "";
            const query = {
              limit: () => query,
              gt: (_field: string, value: string) => { after = value; return query; },
              then: (resolve: (value: unknown) => void) => resolve(mocks.fail
                ? { data: null, error: { message: "erreur de lecture" } }
                : { data: mocks.rows.filter((row) => row.id > after).slice(0, 2), error: null }),
            };
            return query;
          },
        };
      },
    }),
  }),
}));

import { chargerResultats } from "@/lib/resultats-server";

describe("chargement des résultats publiés", () => {
  beforeEach(() => {
    mocks.fail = false;
    mocks.rows = Array.from({ length: 5 }, (_, i) => ({ id: String(i), course: "Trail" }));
  });
  it("parcourt toutes les pages même si Supabase limite le nombre de lignes", async () => {
    const rows = await chargerResultats();
    expect(rows).toHaveLength(5);
    expect(mocks.fields).not.toContain("fichier_pdf");
    expect(mocks.fields).toContain("nationalite");
    expect(rows[4]).not.toHaveProperty("url");
    expect(rows[4]).not.toHaveProperty("fichier_pdf");
  });
  it("signale une erreur de lecture au lieu de renvoyer une liste vide", async () => {
    mocks.fail = true;
    await expect(chargerResultats()).rejects.toThrow("erreur de lecture");
  });
});
