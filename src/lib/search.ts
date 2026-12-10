/**
 * Makes user search text safe to put inside a PostgREST `or=(...)` filter.
 * Commas, parentheses, quotes and wildcards would otherwise change the filter.
 */
export function sanitizeSearchTerm(value: string | null | undefined, maxLength = 60): string {
  if (!value) return "";
  return value
    .replace(/[,()"'*%\\:]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

export function shopSearchFilter(value: string | null | undefined): string | null {
  const term = sanitizeSearchTerm(value);
  if (!term) return null;
  return `shop_name.ilike.%${term}%,location.ilike.%${term}%`;
}
