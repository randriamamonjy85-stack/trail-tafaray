import { getSettings } from "@/lib/settings";
import { chargerResultats } from "@/lib/resultats-server";
import type { ResultatFinisher } from "@/lib/resultats";
import ResultatsTable from "./ResultatsTable";

export const dynamic = "force-dynamic";

export default async function ResultatsPage() {
  const settings = await getSettings();
  if (!settings.resultats_visibles) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="text-3xl font-bold text-[#1F2C3F] mb-4">Résultats</h1>
        <p className="text-stone-600">Les résultats ne sont pas encore publiés. Revenez après l&apos;événement.</p>
      </div>
    );
  }

  let resultats: ResultatFinisher[] | null = null;
  try {
    resultats = await chargerResultats();
  } catch (error) {
    console.error("[resultats]", error);
  }
  if (!resultats) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="text-3xl font-bold text-[#1F2C3F] mb-4">Résultats</h1>
        <p role="alert" className="text-red-700">Les résultats sont temporairement indisponibles.</p>
      </div>
    );
  }
  return <ResultatsTable resultats={resultats} />;
}
