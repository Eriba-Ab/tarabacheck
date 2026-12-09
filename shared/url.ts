/**
 * Validates and normalizes URLs so only safe HTTP/HTTPS links are stored or rendered.
 * Rejects javascript:, data:, file:, blob:, and malformed strings.
 */
export function sanitizeHttpUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function isValidHttpUrl(raw: string): boolean {
  return sanitizeHttpUrl(raw) !== undefined;
}
