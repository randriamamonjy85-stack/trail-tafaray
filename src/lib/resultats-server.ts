import { createAdminClient } from "@/lib/supabase/admin";
import type { ResultatFinisher } from "@/lib/resultats";

export async function chargerResultats(): Promise<ResultatFinisher[]> {
  const supabase = createAdminClient();
  const rows: ResultatFinisher[] = [];
  let after: string | null = null;
  while (true) {
    let query = supabase.from("certificats_finishers")
      .select("id,dossard,nom,prenom,course,categorie,sexe,temps,rang_scratch,rang_sexe,rang_cat,fichier_pdf")
      .order("id").limit(500);
    if (after) query = query.gt("id", after);
    const { data, error } = await query;
    if (error) throw new Error(`Lecture des résultats impossible : ${error.message}`);
    if (!data.length) return rows;
    for (const { fichier_pdf, ...row } of data) {
      rows.push({ ...row, url: supabase.storage.from("certificats").getPublicUrl(fichier_pdf).data.publicUrl });
    }
    after = data[data.length - 1].id;
  }
}
