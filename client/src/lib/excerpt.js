/**
 * Card preview text: whitespace and line breaks flattened, cut at a sentence
 * end when one is close to the limit, otherwise at a word boundary, never mid-word.
 */
export function excerpt(text = '', max = 170) {
  const flat = text.replace(/\s*\n+\s*/g, ' ').replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const slice = flat.slice(0, max);
  // Last real sentence end: ". " not belonging to a list number such as "4. ".
  let sentenceEnd = -1;
  for (const m of slice.matchAll(/[.!?](?= )/g)) {
    if (!/(^|\s)\d+$/.test(slice.slice(0, m.index))) sentenceEnd = m.index;
  }
  if (sentenceEnd >= max * 0.6) return slice.slice(0, sentenceEnd + 1);
  const wordEnd = slice.lastIndexOf(' ');
  return `${slice.slice(0, wordEnd > 0 ? wordEnd : max).replace(/[,;:(\-–]+$/, '')}…`;
}
