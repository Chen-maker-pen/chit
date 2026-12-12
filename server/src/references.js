// Same patterns as the frontend (client/src/lib/references.js), kept small on purpose.
const PATTERNS = [
  ['order', /\b(?:SO|PO|DO|WO|INV|GRN)-\d{3,}\b/g],
  ['sku', /\bSKU-[A-Z0-9]+(?:-[A-Z0-9]+)*\b/g],
  ['bin', /\b[A-Z]-\d{2}-\d{1,2}\b/g],
  ['equipment', /\b(?:FL|PJ|CV|RT)-\d{2,}\b/g],
];

export function extractReferences(text = '') {
  const found = new Map();
  for (const [type, re] of PATTERNS) for (const m of text.matchAll(re)) found.set(m[0], type);
  return [...found].map(([value, type]) => ({ value, type }));
}
