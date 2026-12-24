import type { Metadata } from "next";
import LiveResultsClient from "@/components/LiveResultsClient";

export const metadata: Metadata = {
  title: "Résultats en direct | Trail Tafaray",
  description:
    "Suivez les arrivées en direct du Trail Tafaray : classement live, recherche par dossard ou nom, coureurs encore sur le parcours.",
};

export default function LivePage() {
  return <LiveResultsClient />;
}
