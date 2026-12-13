import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  from: vi.fn(),
  enforceLimits: vi.fn(),
  sendMail: vi.fn(),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ from: mocks.from }) }));
vi.mock("@/lib/rate-limit-shared", () => ({
  clientIp: () => "test-ip",
  enforceLimits: mocks.enforceLimits,
  RateLimitUnavailableError: class extends Error {},
}));
vi.mock("@/lib/notify", () => ({ sendValidationEmail: mocks.sendMail }));

import { POST } from "./route";
import { RateLimitUnavailableError } from "@/lib/rate-limit-shared";

const valid = { nom: " Aina Rabe ", email: " aina@example.com ", message: " Bonjour ! " };
function request(body: unknown) {
  return new Request("http://localhost/api/contact", { method: "POST", body: JSON.stringify(body) });
}

describe("POST /api/contact", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-key");
    mocks.from.mockReturnValue({ insert: mocks.insert });
    mocks.insert.mockResolvedValue({ error: null });
    mocks.enforceLimits.mockResolvedValue(true);
    mocks.sendMail.mockResolvedValue({ ok: true });
  });

  it("refuse les champs invalides avant l'enregistrement", async () => {
    for (const body of [
      { ...valid, email: "pas-un-email" },
      { ...valid, nom: "  " },
      { ...valid, message: "x".repeat(5001) },
      { ...valid, nom: "x".repeat(81) },
      { ...valid, message: "x".repeat(1501) },
      { ...valid, website: "spam" },
      { ...valid, email: "a@example.com\nBcc:spam@example.com" },
    ]) {
      expect((await POST(request(body))).status).toBe(400);
    }
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("nettoie les balises et caractères de contrôle avant l'enregistrement", async () => {
    const response = await POST(request({ ...valid, nom: "<b>Élodie</b>", message: "Bonjour\u0000<b> !</b>" }));
    expect(response.status).toBe(200);
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ nom: "Élodie", message: "Bonjour !" }));
  });

  it("refuse les messages au-delà de la limite", async () => {
    mocks.enforceLimits.mockResolvedValue(false);
    expect((await POST(request(valid))).status).toBe(429);
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("renvoie 503 lorsque le compteur partagé est indisponible", async () => {
    mocks.enforceLimits.mockRejectedValue(new RateLimitUnavailableError());
    expect((await POST(request(valid))).status).toBe(503);
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("enregistre avant de notifier avec l'adresse de réponse du visiteur", async () => {
    const response = await POST(request(valid));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true, notificationSent: true });
    expect(mocks.insert).toHaveBeenCalledWith({ nom: "Aina Rabe", email: "aina@example.com", message: "Bonjour !" });
    expect(mocks.sendMail).toHaveBeenCalledWith(expect.objectContaining({
      to: "trailtafaray@gmail.com",
      replyTo: "aina@example.com",
    }));
    expect(mocks.insert.mock.invocationCallOrder[0]).toBeLessThan(mocks.sendMail.mock.invocationCallOrder[0]);
  });

  it("signale l'échec de notification sans perdre le message enregistré", async () => {
    mocks.sendMail.mockResolvedValue({ ok: false, reason: "service indisponible" });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await POST(request(valid));
    expect(await response.json()).toEqual({ success: true, notificationSent: false });
    expect(mocks.insert).toHaveBeenCalledOnce();
    log.mockRestore();
  });

  it("ne notifie pas si l'enregistrement échoue", async () => {
    mocks.insert.mockResolvedValue({ error: { message: "database error" } });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await POST(request(valid))).status).toBe(500);
    expect(mocks.sendMail).not.toHaveBeenCalled();
    log.mockRestore();
  });
});
