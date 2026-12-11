export type ActiveCourse = {
  id: string;
  nom: string;
  slug: string | null;
  tarif: number;
  type_epreuve: string | null;
  tee_shirt: boolean | null;
};

export function parseActiveCourses(value: unknown): ActiveCourse[] {
  if (!Array.isArray(value)) throw new Error("Liste des courses invalide.");
  return value.map((row: unknown) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error("Course invalide.");
    const course = row as Record<string, unknown>;
    if (typeof course.id !== "string" || !course.id || typeof course.nom !== "string" || !course.nom.trim() ||
        (course.slug != null && typeof course.slug !== "string") ||
        (course.type_epreuve != null && typeof course.type_epreuve !== "string") ||
        (course.tee_shirt != null && typeof course.tee_shirt !== "boolean")) {
      throw new Error("Course invalide.");
    }
    const tarif = Number(course.tarif ?? 0);
    if (!Number.isSafeInteger(tarif) || tarif < 0) throw new Error("Tarif de course invalide.");
    return {
      id: course.id,
      nom: course.nom,
      slug: typeof course.slug === "string" ? course.slug : null,
      tarif,
      type_epreuve: typeof course.type_epreuve === "string" ? course.type_epreuve : null,
      tee_shirt: typeof course.tee_shirt === "boolean" ? course.tee_shirt : null,
    };
  });
}

function normalizeCourseName(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ").toLowerCase();
}

export function findActiveCourse(courses: ActiveCourse[], value: string): ActiveCourse | undefined {
  const query = value.trim();
  if (!query) return undefined;
  const exact = courses.find((course) => course.id.toLowerCase() === query.toLowerCase()) ??
    courses.find((course) => course.slug?.toLowerCase() === query.toLowerCase()) ??
    courses.find((course) => course.nom === query);
  if (exact) return exact;
  const matches = courses.filter((course) => normalizeCourseName(course.nom) === normalizeCourseName(query));
  return matches.length === 1 ? matches[0] : undefined;
}
