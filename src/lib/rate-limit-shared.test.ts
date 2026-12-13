import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { enforceLimits, RateLimitUnavailableError } from "./rate-limit-shared";

const checks = [{ prefix: "test", raw: "client", limit: 1, windowMs: 60_000 }];

describe("limitation partagée", () => {
  it("respecte la décision du compteur partagé", async () => {
    const supabase = { rpc: vi.fn().mockResolvedValue({ data: { allowed: false, remaining: 0 }, error: null }) } as unknown as SupabaseClient;
    expect(await enforceLimits(supabase, checks, true)).toBe(false);
  });

  it("refuse les requêtes sensibles si le compteur partagé est indisponible", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const supabase = { rpc: vi.fn().mockResolvedValue({ data: null, error: { message: "indisponible" } }) } as unknown as SupabaseClient;
    await expect(enforceLimits(supabase, checks, true)).rejects.toBeInstanceOf(RateLimitUnavailableError);
    log.mockRestore();
  });
});
