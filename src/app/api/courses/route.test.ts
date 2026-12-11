import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const mocks = vi.hoisted(() => ({
  gate: vi.fn(),
  from: vi.fn(),
  revalidate: vi.fn(),
  course: { data: { nom: "Trail Découverte" }, error: null } as { data: { nom: string } | null; error: object | null },
  count: { count: 0, error: null } as { count: number | null; error: object | null },
  deleted: { data: [{ id: "1" }], error: null } as { data: { id: string }[] | null; error: object | null },
  remove: vi.fn(),
  countByCourse: vi.fn(),
}));
vi.mock("@/lib/supabase/require-admin", () => ({ requireAdminSession: mocks.gate }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));

import { DELETE, PATCH, POST } from "./route";

const id = "b9c9ad43-3f29-4789-9621-5a304d946092";
const request = () => new Request("http://localhost/api/courses", { method: "DELETE", body: JSON.stringify({ id }) });

describe("DELETE /api/courses", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.course = { data: { nom: "Trail Découverte" }, error: null };
    mocks.count = { count: 0, error: null };
    mocks.deleted = { data: [{ id }], error: null };
    mocks.gate.mockResolvedValue({ response: null, admin: { from: mocks.from } });
    mocks.remove.mockImplementation(() => ({ eq: () => ({ eq: () => ({ select: async () => mocks.deleted }) }) }));
    mocks.countByCourse.mockImplementation(async () => mocks.count);
    mocks.from.mockImplementation((table: string) => {
      if (table === "courses") return {
        select: () => ({ eq: () => ({ maybeSingle: async () => mocks.course }) }),
        delete: mocks.remove,
      };
      return { select: () => ({ eq: mocks.countByCourse }) };
    });
  });

  it("interdit l'accès sans session administrateur", async () => {
    mocks.gate.mockResolvedValue({ response: NextResponse.json({ error: "Non autorisé" }, { status: 401 }) });
    expect((await DELETE(request())).status).toBe(401);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("refuse la suppression si des inscriptions existent", async () => {
    mocks.count = { count: 2, error: null };
    const response = await DELETE(request());
    expect(response.status).toBe(409);
    expect((await response.json()).error).toContain("Désactivez-la");
    expect(mocks.countByCourse).toHaveBeenCalledWith("course", "Trail Découverte");
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("ne supprime pas lorsque le comptage échoue", async () => {
    mocks.count = { count: null, error: { message: "erreur" } };
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await DELETE(request())).status).toBe(500);
    expect(mocks.remove).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it("supprime une course sans inscription et invalide les pages", async () => {
    expect((await DELETE(request())).status).toBe(200);
    expect(mocks.remove).toHaveBeenCalledOnce();
    expect(mocks.revalidate).toHaveBeenCalledWith("/", "layout");
  });

  it("refuse si la course change avant la suppression", async () => {
    mocks.deleted = { data: [], error: null };
    expect((await DELETE(request())).status).toBe(409);
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });

  it("invalide les pages après création et modification", async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn().mockReturnValue({ eq: async () => ({ error: null }) });
    mocks.from.mockReturnValue({ insert, update });
    const newRequest = (method: string) => new Request("http://localhost/api/courses", {
      method,
      body: JSON.stringify({ id, nom: "Trail Découverte", tarif: 0 }),
    });
    expect((await POST(newRequest("POST"))).status).toBe(200);
    expect((await PATCH(newRequest("PATCH"))).status).toBe(200);
    expect(mocks.revalidate).toHaveBeenCalledTimes(2);
    expect(mocks.revalidate).toHaveBeenCalledWith("/", "layout");
  });
});
