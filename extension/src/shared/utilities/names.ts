/** "You" as Meet renders it, in English, major Indian languages and a few European ones. */
const SELF_LABELS = new Set([
  'you', 'आप', 'तुम्ही', 'আপনি', 'તમે', 'ਤੁਸੀਂ', 'நீங்கள்', 'మీరు', 'ನೀವು', 'നിങ്ങൾ', 'tú', 'vous', 'sie', 'você',
]);

/** Trims and removes invisible direction marks. Joiners stay: Indic scripts need them. */
export function cleanName(raw: string): string {
  return raw.normalize('NFC').replace(/[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/\s+/g, ' ').trim();
}

export function isSelfLabel(raw: string): boolean {
  return SELF_LABELS.has(cleanName(raw).toLocaleLowerCase());
}

/** Splits "Asha Verma (You)" into the name and the self marker. */
export function splitSelfMarker(raw: string): { name: string; isSelf: boolean } {
  const name = cleanName(raw);
  const m = /^(.*\S)\s*\(([^()]+)\)$/.exec(name);
  if (m && isSelfLabel(m[2]!)) return { name: m[1]!, isSelf: true };
  return { name, isSelf: false };
}

/** Comparison key only; never displayed. */
export function nameKey(name: string): string {
  return cleanName(name).toLocaleLowerCase();
}
