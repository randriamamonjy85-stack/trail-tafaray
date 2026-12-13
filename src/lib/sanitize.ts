const dangerousSearchCharacters = /[<>{};$\\`]/;

export function sanitizeText(value: unknown, maxLength: number): string | null {
  if (value == null) return "";
  if (typeof value !== "string" || value.length > maxLength) return null;
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, "")
    .trim();
}

export function sanitizeSearch(value: unknown, maxLength = 60): string | null {
  if (typeof value !== "string" || dangerousSearchCharacters.test(value)) return null;
  return sanitizeText(value, maxLength);
}
