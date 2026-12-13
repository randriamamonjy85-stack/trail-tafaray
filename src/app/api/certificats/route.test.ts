import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ from: vi.fn(), enforceLimits: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ from: mocks.from }) }));
vi.mock("@/lib/supabase/require-admin", () => ({ requireAdminSession: vi.fn() }));
vi.mock("@/lib/rate-limit-shared", () => ({
  clientIp: () => "test-ip",
  enforceLimits: mocks.enforceLimits,
  RateLimitUnavailableError: class extends Error {},
}));

import { GET } from "./route";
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
