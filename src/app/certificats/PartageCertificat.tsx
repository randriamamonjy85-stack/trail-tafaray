"use client";

import { useState } from "react";

export type ResultatCertificat = {
  dossard: string;
  nom: string;
  prenom: string;
  course: string;
  temps: string | null;
  rang_scratch: number | null;
  url: string;
};

const SITE_URL = "https://trailtafaray.mg";
const FACEBOOK_URL = "https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Ftrailtafaray.mg";

export function messagePour(resultat: ResultatCertificat) {
  return `Finisher du ${resultat.course} — Trail Tafaray ! Temps : ${resultat.temps?.trim() || "non disponible"} | Classement : ${resultat.rang_scratch ?? "non disponible"}. Retrouvez tous les résultats et certificats sur ${SITE_URL} #TrailTafaray`;
}

export function nomFichier(dossard: string, mobile: boolean) {
  const safe = dossard.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "dossard";
  return `${mobile ? "certificat-trail-tafaray" : "certificat"}-${safe}.png`;
}

async function convertirPdf(url: string): Promise<Blob> {
  const [response, pdfjs] = await Promise.all([
    fetch(url, { cache: "no-store" }).catch((error: unknown) => {
      console.error("[certificats] lecture du PDF", error);
      throw new Error("Impossible de lire le PDF. Vérifiez votre connexion et relancez la recherche.");
    }),
    import("pdfjs-dist/legacy/build/pdf.mjs"),
  ]);
  if (!response.ok) throw new Error("Impossible de lire le PDF. Son lien a peut-être expiré : relancez la recherche.");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdfjs.getDocument({ data: await response.arrayBuffer() });
  try {
    const pdf = await task.promise;
    const page = await pdf.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(3, 4096 / base.width, 4096 / base.height, Math.sqrt(16_000_000 / (base.width * base.height)));
    if (!Number.isFinite(scale) || scale <= 0) throw new Error("Dimensions du certificat invalides.");
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    try {
      await page.render({ canvas, viewport }).promise;
      return await new Promise<Blob>((resolve, reject) => canvas.toBlob(
        (blob) => blob ? resolve(blob) : reject(new Error("La création de l’image PNG a échoué.")),
        "image/png"
      ));
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  } finally {
    await task.destroy();
  }
}

function telecharger(image: Blob, nom: string) {
  const objectUrl = URL.createObjectURL(image);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = nom;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}

function estMobile() {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function peutPartager(fichier: File) {
  try {
    return typeof navigator.share === "function" && typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [fichier] });
  } catch (error) {
    console.error("[certificats] disponibilité du partage", error);
    return false;
  }
}

type PartagePret = { fichier: File; texte: string; possible: boolean };

export default function PartageCertificat({ resultat }: { resultat: ResultatCertificat }) {
  const [busy, setBusy] = useState(false);
  const [notification, setNotification] = useState("");
  const [texteManuel, setTexteManuel] = useState("");
  const [lienFacebook, setLienFacebook] = useState(false);
  const [pret, setPret] = useState<PartagePret | null>(null);

  async function ouvrirPartage(data: PartagePret) {
    setBusy(true);
    try {
      await navigator.share({ files: [data.fichier], text: data.texte, url: SITE_URL });
      setPret(null);
      setNotification("Partage transmis à l’appareil. L’application choisie peut modifier ou ignorer le texte.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setNotification("Partage annulé.");
      } else {
        console.error("[certificats] partage natif", error);
        setNotification("Impossible d’ouvrir le partage. Réessayez ou téléchargez l’image et copiez le texte.");
        setTexteManuel(data.texte);
        setLienFacebook(true);
      }
      setPret(data);
    } finally {
      setBusy(false);
    }
  }

  async function partager() {
    if (busy) return;
    setBusy(true);
    setNotification("Préparation de l’image du certificat…");
    setTexteManuel("");
    setLienFacebook(false);
    setPret(null);
    const texte = messagePour(resultat);
    const mobile = estMobile();
    let popup: Window | null = null;
    let copie: Promise<boolean> | null = null;
    try {
      const fichierTest = new File([], nomFichier(resultat.dossard, true), { type: "image/png" });
      const partageNatif = mobile && peutPartager(fichierTest);
      if (!partageNatif) {
        copie = navigator.clipboard?.writeText
          ? navigator.clipboard.writeText(texte).then(() => true).catch((error: unknown) => {
            console.error("[certificats] presse-papiers", error);
            return false;
          })
          : Promise.resolve(false);
        try {
          popup = window.open("about:blank", "_blank");
          if (popup) {
            popup.opener = null;
            popup.document.title = "Préparation du certificat";
            popup.document.body.textContent = "Préparation de votre certificat pour Facebook…";
          }
        } catch (error) {
          console.error("[certificats] ouverture de Facebook", error);
          popup = null;
        }
      }
      const image = await convertirPdf(resultat.url);
      if (partageNatif) {
        const fichier = new File([image], nomFichier(resultat.dossard, true), { type: "image/png" });
        const data = { fichier, texte, possible: peutPartager(fichier) };
        if (!data.possible) {
          setPret(data);
          setTexteManuel(texte);
          setLienFacebook(true);
          setNotification("Cet appareil ne peut pas partager cette image. Téléchargez-la et copiez le texte pour Facebook.");
          return;
        }
        if (navigator.userActivation && !navigator.userActivation.isActive) {
          setPret(data);
          setNotification("Image prête. Appuyez sur « Ouvrir le partage » pour continuer.");
          return;
        }
        await ouvrirPartage(data);
        return;
      }
      telecharger(image, nomFichier(resultat.dossard, false));
      const copieOk = await copie;
      if (!copieOk) setTexteManuel(texte);
      let popupDisponible = false;
      try {
        if (popup && !popup.closed) {
          popup.location.replace(FACEBOOK_URL);
          popupDisponible = true;
        }
      } catch (error) {
        console.error("[certificats] ouverture de Facebook", error);
      }
      if (!popupDisponible) setLienFacebook(true);
      setNotification(copieOk
        ? "Image du certificat téléchargée et texte copié ! Ajoutez l’image dans la fenêtre Facebook qui s’ouvre et collez-y le texte."
        : "Image du certificat téléchargée. Copiez le texte ci-dessous, puis ajoutez l’image sur Facebook.");
      if (!popupDisponible) {
        setNotification((current) => `${current} La fenêtre a été bloquée ou fermée : utilisez le lien Facebook ci-dessous.`);
      }
    } catch (error) {
      if (popup && !popup.closed) popup.close();
      console.error("[certificats] conversion", error);
      setNotification(error instanceof Error ? error.message : "Impossible de préparer le certificat.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <button type="button" disabled={busy} onClick={partager} className="inline-flex h-[38px] items-center justify-center gap-2 rounded-lg bg-[#1877F2] px-4 text-sm font-semibold text-white hover:bg-[#166fe5] disabled:opacity-50">
        <span aria-hidden="true" className="text-lg font-bold leading-none">f</span>
        {busy ? "Préparation…" : "Publier mon certificat sur Facebook"}
      </button>
      {notification && <p role="status" className="text-sm text-stone-700">{notification}</p>}
      {pret && <div className="flex flex-wrap gap-3 text-sm">
        {pret.possible && <button type="button" disabled={busy} onClick={() => ouvrirPartage(pret)} className="font-semibold text-[#1877F2] underline">Ouvrir le partage</button>}
        <button type="button" disabled={busy} onClick={() => telecharger(pret.fichier, pret.fichier.name)} className="font-semibold text-[#1877F2] underline">Télécharger l’image</button>
      </div>}
      {texteManuel && <label className="block text-sm text-stone-700">Texte à copier
        <textarea readOnly value={texteManuel} rows={3} className="mt-1 block w-full rounded-lg border border-stone-300 p-2 text-sm" onFocus={(event) => event.currentTarget.select()} />
      </label>}
      {lienFacebook && <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-[#1877F2] underline">Ouvrir Facebook</a>}
    </div>
  );
}
