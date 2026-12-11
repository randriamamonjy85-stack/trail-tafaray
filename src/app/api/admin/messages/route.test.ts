import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const mocks = vi.hoisted(() => ({ gate: vi.fn() }));
vi.mock("@/lib/supabase/require-admin", () => ({ requireAdminSession: mocks.gate }));

import { DELETE, GET, PATCH } from "./route";

describe("API messages administrateur", () => {
  beforeEach(() => vi.clearAllMocks());

  it("refuse la lecture et les modifications sans session administrateur", async () => {
    mocks.gate.mockResolvedValue({ response: NextResponse.json({ error: "Non autorisé" }, { status: 401 }) });
    expect((await GET(new Request("http://localhost/api/admin/messages"))).status).toBe(401);
    expect((await PATCH(new Request("http://localhost/api/admin/messages", { method: "PATCH" }))).status).toBe(401);
    expect((await DELETE(new Request("http://localhost/api/admin/messages", { method: "DELETE" }))).status).toBe(401);
  });

  it("refuse un identifiant invalide même pour un administrateur", async () => {
    const from = vi.fn();
    mocks.gate.mockResolvedValue({ response: null, admin: { from } });
    const request = () => new Request("http://localhost/api/admin/messages", {
      method: "DELETE",
      body: JSON.stringify({ id: "invalide" }),
    });
    expect((await DELETE(request())).status).toBe(400);
    expect(from).not.toHaveBeenCalled();
  });

  it("marque comme lu et supprime uniquement l'identifiant demandé", async () => {
    const id = "6a95ecba-a13d-457a-b94e-8e7080d24fb1";
    const select = vi.fn().mockResolvedValue({ data: [{ id }], error: null });
    const eq = vi.fn().mockReturnValue({ select });
    const update = vi.fn().mockReturnValue({ eq });
    const remove = vi.fn().mockReturnValue({ eq });
    mocks.gate.mockResolvedValue({ response: null, admin: { from: () => ({ update, delete: remove }) } });
    const request = (method: string) => new Request("http://localhost/api/admin/messages", {
      method,
      body: JSON.stringify({ id }),
    });
    expect((await PATCH(request("PATCH"))).status).toBe(200);
    expect(update).toHaveBeenCalledWith({ lu: true });
    expect(eq).toHaveBeenCalledWith("id", id);
    expect((await DELETE(request("DELETE"))).status).toBe(200);
    expect(remove).toHaveBeenCalledOnce();
    expect(eq).toHaveBeenCalledTimes(2);
  });
});
