"use client";

import { useState, type MouseEvent } from "react";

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
const FACEBOOK_MOBILE_URL = "https://m.facebook.com/";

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

function copierTexte(texte: string): Promise<boolean> {
  try {
    if (!navigator.clipboard?.writeText) return Promise.resolve(false);
    return navigator.clipboard.writeText(texte).then(() => true).catch((error: unknown) => {
      console.error("[certificats] presse-papiers", error);
      return false;
    });
  } catch (error) {
    console.error("[certificats] presse-papiers", error);
    return Promise.resolve(false);
  }
}

function ouvrirFenetrePreparation(): Window | null {
  try {
    const popup = window.open("about:blank", "_blank");
    if (popup) {
      popup.opener = null;
      popup.document.title = "Préparation du certificat";
      popup.document.body.textContent = "Préparation de votre certificat pour Facebook…";
    }
    return popup;
  } catch (error) {
    console.error("[certificats] ouverture de Facebook", error);
    return null;
  }
}

function ouvrirFacebook(popup: Window | null, url: string): boolean {
  try {
    if (popup && !popup.closed) {
      popup.location.replace(url);
      return true;
    }
  } catch (error) {
    console.error("[certificats] ouverture de Facebook", error);
  }
  return false;
}

type PartagePret = { fichier: File; possible: boolean };

export function partagerImage(fichier: File) {
  return navigator.share({ files: [fichier], title: "Mon certificat Trail Tafaray" });
}

export default function PartageCertificat({ resultat }: { resultat: ResultatCertificat }) {
  const [busy, setBusy] = useState(false);
  const [notification, setNotification] = useState("");
  const [texteManuel, setTexteManuel] = useState("");
  const [lienFacebook, setLienFacebook] = useState("");
  const [pret, setPret] = useState<PartagePret | null>(null);
  const [etatCopie, setEtatCopie] = useState<"repos" | "en-cours" | "reussie" | "echec">("repos");

  function copierAvecRetour(texte: string) {
    setEtatCopie("en-cours");
    void copierTexte(texte).then((copieOk) => {
      setEtatCopie(copieOk ? "reussie" : "echec");
      setTexteManuel(copieOk ? "" : texte);
    });
  }

  async function ouvrirPartage(data: PartagePret) {
    setBusy(true);
    try {
      await partagerImage(data.fichier);
      setNotification("Partage transmis à l’appareil.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setNotification("Partage annulé.");
      } else {
        console.error("[certificats] partage natif", error);
        setNotification("Impossible d’ouvrir le partage. Réessayez ou téléchargez l’image et copiez le texte.");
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
    setLienFacebook("");
    setPret(null);
    const texte = messagePour(resultat);
    const mobile = estMobile();
    let popup: Window | null = null;
    copierAvecRetour(texte);
    try {
      const fichierTest = new File([], nomFichier(resultat.dossard, true), { type: "image/png" });
      const partageNatif = mobile && peutPartager(fichierTest);
      if (!mobile) popup = ouvrirFenetrePreparation();
      const image = await convertirPdf(resultat.url);
      if (mobile) {
        const fichier = new File([image], nomFichier(resultat.dossard, true), { type: "image/png" });
        const data = { fichier, possible: partageNatif && peutPartager(fichier) };
        setPret(data);
        if (!data.possible) {
          setNotification("Cet appareil ne peut pas partager cette image. Utilisez le lien de téléchargement pour ouvrir Facebook.");
          return;
        }
        if (navigator.userActivation && !navigator.userActivation.isActive) {
          setNotification("Image prête : appuyez sur « Ouvrir le partage ».");
          return;
        }
        setNotification("Ouverture du partage…");
        await ouvrirPartage(data);
        return;
      }
      telecharger(image, nomFichier(resultat.dossard, false));
      const popupDisponible = ouvrirFacebook(popup, FACEBOOK_URL);
      if (!popupDisponible) setLienFacebook(FACEBOOK_URL);
      setNotification("Image du certificat téléchargée. Ajoutez-la dans la fenêtre Facebook qui s’ouvre.");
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

  async function partagerSecours(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotification("Préparation de l’image du certificat…");
    setLienFacebook("");
    const texte = messagePour(resultat);
    copierAvecRetour(texte);
    const popup = ouvrirFenetrePreparation();
    try {
      const fichier = pret?.fichier ?? new File([await convertirPdf(resultat.url)], nomFichier(resultat.dossard, true), { type: "image/png" });
      setPret({ fichier, possible: peutPartager(fichier) });
      telecharger(fichier, fichier.name);
      const popupDisponible = ouvrirFacebook(popup, FACEBOOK_MOBILE_URL);
      if (!popupDisponible) setLienFacebook(FACEBOOK_MOBILE_URL);
      setNotification(`Téléchargement lancé : ajoutez l’image depuis vos téléchargements sur Facebook.${popupDisponible ? "" : " La fenêtre a été bloquée ou fermée : utilisez le lien Facebook ci-dessous."}`);
    } catch (error) {
      if (popup && !popup.closed) popup.close();
      console.error("[certificats] téléchargement", error);
      setNotification(error instanceof Error ? error.message : "Impossible de préparer le certificat.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <a href={resultat.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center justify-center rounded-lg border border-[#A1532D] px-4 text-sm font-semibold text-[#A1532D] hover:bg-orange-50">Afficher / télécharger le PDF</a>
        <button type="button" disabled={busy} onClick={partager} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#1877F2] px-4 text-sm font-semibold text-white hover:bg-[#166fe5] disabled:opacity-50">
          <span aria-hidden="true" className="text-lg font-bold leading-none">f</span>
          {busy ? "Préparation…" : "Publier mon certificat sur Facebook"}
        </button>
      </div>
      {etatCopie !== "repos" && <div role="status" className={`flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-sm ${etatCopie === "echec" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}>
        <span>{etatCopie === "reussie" ? "✓ Texte d’accompagnement copié ! Sur Facebook, appuyez simplement sur « Coller » dans la zone de texte au-dessus de votre certificat." : etatCopie === "echec" ? "Copie impossible : copiez le texte ci-dessous ou réessayez." : "Copie du texte en cours…"}</span>
        {etatCopie !== "en-cours" && <button type="button" onClick={() => copierAvecRetour(messagePour(resultat))} className="font-semibold underline">Copier à nouveau le texte</button>}
      </div>}
      <a href={FACEBOOK_MOBILE_URL} target="_blank" rel="noopener noreferrer" aria-disabled={busy} onClick={partagerSecours} className="block text-sm text-stone-600 underline">Facebook n’apparaît pas ? Télécharger l’image PNG et ouvrir Facebook</a>
      {notification && <p role="status" className="text-sm text-stone-700">{notification}</p>}
      {pret && <div className="flex flex-wrap gap-3 text-sm">
        {pret.possible && <button type="button" disabled={busy} onClick={() => ouvrirPartage(pret)} className="font-semibold text-[#1877F2] underline">Ouvrir le partage</button>}
        <button type="button" disabled={busy} onClick={() => telecharger(pret.fichier, pret.fichier.name)} className="font-semibold text-[#1877F2] underline">Télécharger l’image</button>
      </div>}
      {texteManuel && <label className="block text-sm text-stone-700">Texte à copier
        <textarea readOnly value={texteManuel} rows={3} className="mt-1 block w-full rounded-lg border border-stone-300 p-2 text-sm" onFocus={(event) => event.currentTarget.select()} />
      </label>}
      {lienFacebook && <a href={lienFacebook} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-[#1877F2] underline">Ouvrir Facebook</a>}
    </div>
  );
}
