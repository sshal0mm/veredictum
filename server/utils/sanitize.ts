const NAMED_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&#x27;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&mdash;': '—',
  '&ndash;': '–',
  '&rsquo;': '’',
  '&lsquo;': '‘',
  '&rdquo;': '”',
  '&ldquo;': '“',
};

/**
 * Strip HTML tags and decode entities from untrusted social text so nothing renders raw HTML.
 */
export function sanitizePlainText(input: string | null | undefined, maxLen = 600): string {
  if (!input) return '';
  let text = String(input)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|blockquote)>/gi, ' ')
    .replace(/<[^>]+>/g, '');

  text = text.replace(/&(?:#(\d+)|#x([0-9a-f]+)|[a-z]+);/gi, (match, dec, hex) => {
    if (dec) {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    if (hex) {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[match.toLowerCase()] ?? match;
  });

  text = text.replace(/\s+/g, ' ').trim();
  if (maxLen > 0 && text.length > maxLen) {
    return `${text.slice(0, maxLen - 1).trimEnd()}…`;
  }
  return text;
}

export function summarizeRule(rawRule: string | null | undefined, maxLen = 220): string {
  const clean = sanitizePlainText(rawRule, 1200);
  if (!clean) return 'Check venue contract page for official settlement terms.';
  const sentences = clean.split(/(?<=[.!?])\s+/).filter(Boolean);
  const picked = sentences.slice(0, 2).join(' ');
  if (picked.length <= maxLen) return picked;
  return `${picked.slice(0, maxLen - 1).trimEnd()}…`;
}
