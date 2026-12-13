import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  course: { data: { nom: "Trail Découverte", tarif: 0, type_epreuve: "RUN", tee_shirt: true }, error: null } as {
    data: { nom: string; tarif: number; type_epreuve: string; tee_shirt: boolean } | null;
    error: object | null;
  },
  courseFilter: vi.fn(),
  computeCategory: vi.fn(() => "SEH"),
}));
vi.mock("@/lib/supabase/require-admin", () => ({ requireAdminSession: vi.fn() }));
vi.mock("@/lib/rate-limit-shared", () => ({
  clientIp: () => "test-ip",
  enforceLimits: vi.fn(async () => true),
  RateLimitUnavailableError: class extends Error {},
}));
vi.mock("@/lib/categories-engine", () => ({
  parseDateNaissance: () => ({ year: 1990, month: 1, day: 1 }),
  computeCategory: mocks.computeCategory,
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from(table: string) {
      if (table === "site_settings") return { select: () => ({ eq: () => ({ single: async () => ({ data: { inscriptions_ouvertes: true, tarif_decouverte: 25000 }, error: null }) }) }) };
      if (table === "courses") return { select: () => ({ eq: () => ({ eq: (field: string, value: string) => {
        mocks.courseFilter(field, value);
        return { maybeSingle: async () => mocks.course };
      } }) }) };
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
import { enforceLimits, RateLimitUnavailableError } from "@/lib/rate-limit-shared";

function request(prixCourseAffiche: number, course = "Trail Découverte", courseId?: string) {
  return new Request("http://localhost/api/inscriptions", {
    method: "POST",
    body: JSON.stringify({
      prenom: "Aina", nom: "Rabe", dateNaissance: "01/01/1990", genre: "Homme",
      telephone: "0340000000", numeroIdentite: "123", course, courseId,
      acceptReglement: true, prixCourseAffiche,
    }),
  });
}

describe("tarif de l'inscription", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceLimits).mockResolvedValue(true);
    mocks.course = { data: { nom: "Trail Découverte", tarif: 0, type_epreuve: "RUN", tee_shirt: true }, error: null };
    mocks.insert.mockResolvedValue({ error: null });
  });

  it("enregistre le tarif zéro de la course, même si les anciens paramètres sont payants", async () => {
    const response = await POST(request(0));
    expect(response.status).toBe(200);
    expect((await response.json()).montantTotal).toBe(0);
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ montant_declare: 0 }));
  });

  it("utilise aussi le tarif non nul de la course plutôt que l'ancien réglage", async () => {
    mocks.course.data!.tarif = 50000;
    const response = await POST(request(50000));
    expect(response.status).toBe(200);
    expect((await response.json()).montantTotal).toBe(50000);
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ montant_declare: 50000 }));
  });

  it("refuse un tarif affiché dépassé au lieu de changer le montant silencieusement", async () => {
    mocks.course.data!.tarif = 25000;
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

  it("accepte une nouvelle course par identifiant et transmet sa discipline", async () => {
    const id = "3152864c-441b-47dc-9eb3-8db6063d6c92";
    mocks.course.data = { nom: "VTT Beka", tarif: 60000, type_epreuve: "BIKE", tee_shirt: false };
    const response = await POST(request(60000, "VTT Beka", id));
    expect(response.status).toBe(200);
    expect(mocks.courseFilter).toHaveBeenCalledWith("id", id);
    expect(mocks.computeCategory).toHaveBeenCalledWith(expect.anything(), expect.anything(), "VTT Beka", expect.anything(), expect.objectContaining({ typeEpreuve: "BIKE" }));
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ course: "VTT Beka", montant_declare: 60000, taille_tee: null }));
  });

  it("attribue des références distinctes aux nouvelles courses", async () => {
    mocks.course.data = { nom: "VTT Beka", tarif: 0, type_epreuve: "BIKE", tee_shirt: true };
    const first = await POST(request(0, "VTT Beka"));
    mocks.course.data.nom = "Nouvelle course";
    const second = await POST(request(0, "Nouvelle course"));
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect((await first.json()).reference).not.toBe((await second.json()).reference);
  });

  it("refuse une course renommée pendant la saisie", async () => {
    mocks.course.data!.nom = "Nouveau nom";
    expect((await POST(request(0, "Ancien nom", "3152864c-441b-47dc-9eb3-8db6063d6c92"))).status).toBe(409);
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("refuse le piège et les champs trop longs avant l'enregistrement", async () => {
    for (const changes of [{ website: "bot" }, { nom: "x".repeat(81) }, { telephone: "1".repeat(26) }, { organisation: "x".repeat(81) }]) {
      const body = await request(0).json();
      const response = await POST(new Request("http://localhost/api/inscriptions", { method: "POST", body: JSON.stringify({ ...body, ...changes }) }));
      expect(response.status).toBe(400);
    }
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("nettoie le nom et le club avant l'enregistrement", async () => {
    const body = await request(0).json();
    const response = await POST(new Request("http://localhost/api/inscriptions", { method: "POST", body: JSON.stringify({ ...body, nom: "<b>Rabe</b>", organisation: "Club\u0000" }) }));
    expect(response.status).toBe(200);
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ nom: "Rabe", organisation: "Club" }));
  });

  it("refuse les inscriptions si le compteur partagé est indisponible", async () => {
    vi.mocked(enforceLimits).mockRejectedValue(new RateLimitUnavailableError());
    expect((await POST(request(0))).status).toBe(503);
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});
