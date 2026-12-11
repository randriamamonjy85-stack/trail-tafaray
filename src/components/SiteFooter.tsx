import { getSettings } from "@/lib/settings";

export default async function SiteFooter() {
  const s = await getSettings();
  const anyS = s as any;
  const footerEmail = anyS.footer_email?.trim() || "trailtafaray@gmail.com";

  return (
    <footer className="bg-[#0f1b2d] bg-[radial-gradient(700px_300px_at_80%_0%,rgba(183,121,61,0.18),transparent_60%)] text-stone-300 py-4 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-5">
          <div className="col-span-2 md:col-span-1">
            <h3 className="text-white font-semibold text-base mb-2 tracking-tight">Trail Tafaray</h3>
            <p className="leading-normal text-stone-400">
              {anyS.footer_texte ||
                "Association organisatrice d'événements trail et VTT à Anjeva, Madagascar."}
            </p>
          </div>
          <div>
            <h4 className="text-white/95 font-medium mb-2">Navigation</h4>
            <ul className="space-y-1">
              <li><a href="/evenements" className="hover:text-[#d9a441] transition">Événements</a></li>
              <li><a href="/courses" className="hover:text-[#d9a441] transition">Courses</a></li>
              <li><a href="/inscription" className="hover:text-[#d9a441] transition">Inscription</a></li>
              <li><a href="/galerie" className="hover:text-[#d9a441] transition">Galerie</a></li>
              <li><a href="/documents" className="hover:text-[#d9a441] transition">Documents</a></li>
            </ul>
          </div>
          <div>
            <h4 className="text-white/95 font-medium mb-2">Légal</h4>
            <ul className="space-y-1">
              <li><a href="/mentions-legales" className="hover:text-[#d9a441] transition">Mentions légales</a></li>
              <li><a href="/confidentialite" className="hover:text-[#d9a441] transition">Confidentialité</a></li>
              <li><a href="/reglement" className="hover:text-[#d9a441] transition">Règlement</a></li>
            </ul>
          </div>
          <div>
            <h4 className="text-white/95 font-medium mb-2">Contact</h4>
            <p className="text-stone-400">{anyS.footer_adresse || "Anjeva, Madagascar"}</p>
            {footerEmail && (
              <p className="mt-2">
                <a href={`mailto:${footerEmail}`} className="hover:text-[#d9a441] transition">
                  {footerEmail}
                </a>
              </p>
            )}
            {anyS.footer_tel && <p className="mt-1 text-stone-400">{anyS.footer_tel}</p>}
            <div className="flex flex-wrap gap-3 mt-2">
              {anyS.facebook_url && (
                <a href={anyS.facebook_url} target="_blank" rel="noopener noreferrer" className="hover:text-[#d9a441] transition">
                  Facebook
                </a>
              )}
              {anyS.instagram_url && (
                <a href={anyS.instagram_url} target="_blank" rel="noopener noreferrer" className="hover:text-[#d9a441] transition">
                  Instagram
                </a>
              )}
              {anyS.youtube_url && (
                <a href={anyS.youtube_url} target="_blank" rel="noopener noreferrer" className="hover:text-[#d9a441] transition">
                  YouTube
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="mt-5 pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-stone-500">
          <span>© {new Date().getFullYear()} Association Trail Tafaray. Tous droits réservés.</span>
          <span className="text-stone-600">RUN · BIKE · ANJEVA</span>
        </div>
      </div>
    </footer>
  );
}
