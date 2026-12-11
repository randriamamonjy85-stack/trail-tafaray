import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  course: { data: { tarif: 0 }, error: null } as { data: { tarif: number } | null; error: object | null },
}));
vi.mock("@/lib/supabase/require-admin", () => ({ requireAdminSession: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: () => ({ ok: true }) }));
vi.mock("@/lib/categories-engine", () => ({
  parseDateNaissance: () => ({ year: 1990, month: 1, day: 1 }),
  computeCategory: () => "SEH",
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from(table: string) {
      if (table === "site_settings") return { select: () => ({ eq: () => ({ single: async () => ({ data: { inscriptions_ouvertes: true, tarif_decouverte: 25000 }, error: null }) }) }) };
      if (table === "courses") return { select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => mocks.course }) }) }) };
      if (table === "category_rules") return { select: () => ({ eq: async () => ({ data: [], error: null }) }) };
      if (table === "reference_counters") return {
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { last_seq: 5 }, error: null }) }) }),
        upsert: async () => ({ error: null }),
      };
      if (table === "inscriptions") return { insert: mocks.insert };
      throw new Error(`Table inattendue : ${table}`);
    },
  }),
}));

import { POST } from "./route";

function request(prixCourseAffiche: number) {
  return new Request("http://localhost/api/inscriptions", {
    method: "POST",
    body: JSON.stringify({
      prenom: "Aina", nom: "Rabe", dateNaissance: "01/01/1990", genre: "Homme",
      telephone: "0340000000", numeroIdentite: "123", course: "Trail Découverte",
      acceptReglement: true, prixCourseAffiche,
    }),
  });
}

describe("tarif de l'inscription", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.course = { data: { tarif: 0 }, error: null };
    mocks.insert.mockResolvedValue({ error: null });
  });

  it("enregistre le tarif zéro de la course, même si les anciens paramètres sont payants", async () => {
    const response = await POST(request(0));
    expect(response.status).toBe(200);
    expect((await response.json()).montantTotal).toBe(0);
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ montant_declare: 0 }));
  });

  it("utilise aussi le tarif non nul de la course plutôt que l'ancien réglage", async () => {
    mocks.course = { data: { tarif: 50000 }, error: null };
    const response = await POST(request(50000));
    expect(response.status).toBe(200);
    expect((await response.json()).montantTotal).toBe(50000);
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ montant_declare: 50000 }));
  });

  it("refuse un tarif affiché dépassé au lieu de changer le montant silencieusement", async () => {
    mocks.course = { data: { tarif: 25000 }, error: null };
    expect((await POST(request(0))).status).toBe(409);
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("demande d'actualiser un ancien formulaire sans tarif affiché", async () => {
    const oldRequest = request(0);
    const body = await oldRequest.json();
    delete body.prixCourseAffiche;
    const response = await POST(new Request("http://localhost/api/inscriptions", { method: "POST", body: JSON.stringify(body) }));
    expect(response.status).toBe(409);
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("refuse une course désactivée ou supprimée", async () => {
    mocks.course = { data: null, error: null };
    expect((await POST(request(0))).status).toBe(400);
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});
