import { getSettings } from "@/lib/settings";
import ContactEmailText from "@/components/ContactEmailText";

export const dynamic = "force-dynamic";

export default async function ConfidentialitePage() {
  const settings = await getSettings();
  const content =
    (settings as any).politique_confidentialite ||
    "Politique de confidentialité de l'Association Trail Tafaray. Contenu à compléter depuis l'administration.";

  return (
    <div className="max-w-3xl mx-auto px-4 py-16">
      <h1 className="text-4xl font-bold text-[#1F2C3F] mb-8">Politique de confidentialité</h1>
      <div className="bg-white rounded-2xl border border-stone-200 p-8 whitespace-pre-line text-stone-700">
        <ContactEmailText text={content} />
      </div>
    </div>
  );
}
