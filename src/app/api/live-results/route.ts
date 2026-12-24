import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const CACHE_CONTROL = "public, s-maxage=5, stale-while-revalidate=10";

const DONNEES_VIDES = { evenement: "", arrives: [], enCourse: [], enCourseFournis: false };

function resultsResponse(data: unknown) {
  return NextResponse.json(data, {
    headers: { "Cache-Control": CACHE_CONTROL },
  });
}

export async function GET() {
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.storage
      .from("certificats")
      .download("live/results.json");

    if (error || !data) {
      return resultsResponse(DONNEES_VIDES);
    }

    const buffer = await data.arrayBuffer();
    const text = new TextDecoder().decode(buffer);
    const json = JSON.parse(text);
    return resultsResponse(json);
  } catch {
    return resultsResponse(DONNEES_VIDES);
  }
}