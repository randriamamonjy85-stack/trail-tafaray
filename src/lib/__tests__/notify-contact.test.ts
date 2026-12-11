import { afterEach, describe, expect, it, vi } from "vitest";
import { sendValidationEmail } from "../notify";

describe("notification de contact par Resend", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("transmet l'adresse du visiteur en reply_to", async () => {
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("GMAIL_USER", "");
    vi.stubEnv("SMTP_PASS", "");
    vi.stubEnv("GMAIL_APP_PASSWORD", "");
    vi.stubEnv("RESEND_API_KEY", "test-key");
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    const result = await sendValidationEmail({
      to: "trailtafaray@gmail.com",
      replyTo: "visiteur@example.com",
      subject: "Contact",
      text: "Bonjour",
    });
    expect(result.ok).toBe(true);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      to: ["trailtafaray@gmail.com"],
      reply_to: "visiteur@example.com",
    });
  });
});
