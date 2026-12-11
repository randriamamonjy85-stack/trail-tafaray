import { afterEach, expect, it, vi } from "vitest";
import { partagerImage } from "./PartageCertificat";

afterEach(() => vi.unstubAllGlobals());

it("partage uniquement le PNG et le titre, sans texte ni URL", async () => {
  const share = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { share });
  const fichier = new File(["image"], "certificat.png", { type: "image/png" });

  await partagerImage(fichier);

  expect(share).toHaveBeenCalledOnce();
  expect(share).toHaveBeenCalledWith({ files: [fichier], title: "Mon certificat Trail Tafaray" });
});
