import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import LiveResultsClient from "@/components/LiveResultsClient";

export const metadata: Metadata = {
  title: "Résultats en direct | Trail Tafaray",
  description:
    "Suivez les arrivées en direct du Trail Tafaray : classement live, recherche par dossard ou nom, coureurs encore sur le parcours.",
};

export const dynamic = "force-dynamic";

export default async function LivePage() {
  const settings = await getSettings();
  if (!settings.live_visible) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="text-3xl font-bold text-[#1F2C3F] mb-4">Résultats en direct</h1>
        <p className="text-stone-600">Aucun direct en cours pour le moment.</p>
      </div>
    );
  }
  return <LiveResultsClient />;
}