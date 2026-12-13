import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ from: vi.fn(), enforceLimits: vi.fn(), gate: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ from: mocks.from }) }));
vi.mock("@/lib/supabase/require-admin", () => ({ requireAdminSession: mocks.gate }));
vi.mock("@/lib/rate-limit-shared", () => ({
  clientIp: () => "test-ip",
  enforceLimits: mocks.enforceLimits,
  RateLimitUnavailableError: class extends Error {},
}));

import { GET, POST } from "./route";
import { RateLimitUnavailableError } from "@/lib/rate-limit-shared";

function request(dossard: string, nom: string) {
  const params = new URLSearchParams({ dossard, nom });
  return new Request(`http://localhost/api/certificats?${params}`);
}

describe("recherche de certificats", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.enforceLimits.mockResolvedValue(true);
    mocks.from.mockReturnValue({ select: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: [], error: null }) }) }) }) });
  });

  describe("import de la nationalité", () => {
    const path = "zip-imports/00000000-0000-4000-8000-000000000001.pdf";
    const upsert = vi.fn();
    const remove = vi.fn().mockResolvedValue({ error: null });
    const admin = {
      storage: { from: () => ({ download: async () => ({ data: new Blob(["%PDF-test"]), error: null }), remove }) },
      from: () => ({ upsert }),
    };
    const base = { dossard: "12", nom: "Rabe", prenom: "Aina", course: "Trail" };
    const request = (metadata: object) => new Request("http://localhost/api/certificats", {
      method: "POST", body: JSON.stringify({ action: "finish", path, metadata }),
    });

    beforeEach(() => {
      vi.clearAllMocks();
      mocks.gate.mockResolvedValue({ admin });
      upsert.mockReturnValue({ select: async () => ({ data: [{ id: "1" }], error: null }) });
    });

    it.each([
      [{ nationalite: " fra " }, "FRA"],
      [{ nationality: "mu" }, "MU"],
      [{ pays: "Réunion" }, "REU"],
      [{ nat: "zaf" }, "ZAF"],
      [{}, "MDG"],
    ])("enregistre la nationalité %j", async (input, expected) => {
      expect((await POST(request({ ...base, ...input }))).status).toBe(200);
      expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ nationalite: expected }), expect.anything());
    });

    it("refuse une nationalité non reconnue sans écrire en base", async () => {
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      expect((await POST(request({ ...base, nationalite: "inconnue" }))).status).toBe(400);
      expect(upsert).not.toHaveBeenCalled();
      expect(remove).toHaveBeenCalled();
      log.mockRestore();
    });
  });

  it("refuse les caractères interdits et les recherches trop longues", async () => {
    for (const [dossard, nom] of [["<1>", "Rabe"], ["1", "Rabe;"], ["1".repeat(26), "Rabe"], ["1", "x".repeat(61)]]) {
      expect((await GET(request(dossard, nom))).status).toBe(400);
    }
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("accepte les recherches valides et limite les tentatives avant consultation", async () => {
    expect((await GET(request("12", "Élodie"))).status).toBe(200);
    mocks.enforceLimits.mockResolvedValue(false);
    mocks.from.mockClear();
    expect((await GET(request("12", "Élodie"))).status).toBe(429);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("refuse la recherche si le compteur partagé est indisponible", async () => {
    mocks.enforceLimits.mockRejectedValue(new RateLimitUnavailableError());
    expect((await GET(request("12", "Rabe"))).status).toBe(503);
    expect(mocks.from).not.toHaveBeenCalled();
  });
});
