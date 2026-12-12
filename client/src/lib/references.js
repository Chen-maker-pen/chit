/**
 * Detects warehouse / factory references inside free text, so a plain note
 * becomes linked to the records it talks about (orders, SKUs, bins).
 * Patterns are ordered: the first match at a position wins.
 */
export const REFERENCE_TYPES = [
  { type: 'order', label: 'Order', pattern: /\b(?:SO|PO|DO|WO|INV|GRN)-\d{3,}\b/ },
  { type: 'sku', label: 'SKU', pattern: /\bSKU-[A-Z0-9]+(?:-[A-Z0-9]+)*\b/ },
  { type: 'bin', label: 'Bin', pattern: /\b[A-Z]-\d{2}-\d{1,2}\b/ },
  { type: 'equipment', label: 'Equipment', pattern: /\b(?:FL|PJ|CV|RT)-\d{2,}\b/ },
];

const combined = new RegExp(REFERENCE_TYPES.map((r) => `(${r.pattern.source})`).join('|'), 'g');

/** Split text into plain and reference tokens (safe to render without v-html). */
export function tokenize(text = '') {
  const tokens = [];
  let last = 0;
  for (const match of text.matchAll(combined)) {
    if (match.index > last) tokens.push({ text: text.slice(last, match.index) });
    const groupIndex = match.slice(1).findIndex((g) => g !== undefined);
    tokens.push({ text: match[0], ref: REFERENCE_TYPES[groupIndex].type });
    last = match.index + match[0].length;
  }
  if (last < text.length) tokens.push({ text: text.slice(last) });
  return tokens;
}

/** Unique references in one text, in order of appearance. */
export function extractReferences(text = '') {
  const seen = new Map();
  for (const t of tokenize(text)) if (t.ref && !seen.has(t.text)) seen.set(t.text, { value: t.text, type: t.ref });
  return [...seen.values()];
}

/** References across many notes, most mentioned first. */
export function aggregateReferences(notes, max = 12) {
  const counts = new Map();
  for (const note of notes) {
    for (const ref of extractReferences(`${note.title}\n${note.content}`)) {
      const entry = counts.get(ref.value) ?? { ...ref, count: 0 };
      entry.count += 1;
      counts.set(ref.value, entry);
    }
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)).slice(0, max);
}

export const refStyle = {
  order: 'bg-sky-400/10 text-sky-300 ring-sky-400/25',
  sku: 'bg-amber-400/10 text-amber-300 ring-amber-400/25',
  bin: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/25',
  equipment: 'bg-violet-400/10 text-violet-300 ring-violet-400/25',
};
