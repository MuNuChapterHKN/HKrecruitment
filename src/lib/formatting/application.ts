export function normalizeWhitespace(value: string): string {
  return value.trim().replace(/\s+/gu, ' ');
}

export function suggestNameFormatting(value: string): string {
  const cleaned = normalizeWhitespace(value);

  const lower = cleaned.toLowerCase();
  const upper = cleaned.toUpperCase();

  if (cleaned !== lower && cleaned !== upper) {
    return cleaned;
  }

  return lower.replace(
    /(^|[\s'’\-])(\p{L})/gu,
    (_, separator: string, letter: string) => separator + letter.toUpperCase()
  );
}
