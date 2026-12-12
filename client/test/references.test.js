import { describe, it, expect } from 'vitest';
import { tokenize, extractReferences, aggregateReferences } from '../src/lib/references.js';

describe('reference detection', () => {
  it('finds orders, SKUs, bins and equipment', () => {
    const refs = extractReferences('Load SO-10293 from A-03-2, SKU-PAL-4410 short, FL-07 down, GRN-5521 ok');
    expect(refs).toEqual([
      { value: 'SO-10293', type: 'order' },
      { value: 'A-03-2', type: 'bin' },
      { value: 'SKU-PAL-4410', type: 'sku' },
      { value: 'FL-07', type: 'equipment' },
      { value: 'GRN-5521', type: 'order' },
    ]);
  });

  it('ignores look-alikes', () => {
    expect(extractReferences('so-123 lowercase, SO-12 too short, AB-03-2 two letters, 2026-12-12 a date')).toEqual([]);
  });

  it('tokenizes text losslessly so it can be rendered without v-html', () => {
    const text = '<b>x</b> SO-1001 and A-01-1.';
    const tokens = tokenize(text);
    expect(tokens.map((t) => t.text).join('')).toBe(text);
    expect(tokens.filter((t) => t.ref).map((t) => t.text)).toEqual(['SO-1001', 'A-01-1']);
  });

  it('dedupes within a note and counts across notes', () => {
    const notes = [
      { title: 'SO-1001', content: 'SO-1001 again, B-02-1' },
      { title: 'x', content: 'SO-1001' },
    ];
    expect(aggregateReferences(notes)).toEqual([
      { value: 'SO-1001', type: 'order', count: 2 },
      { value: 'B-02-1', type: 'bin', count: 1 },
    ]);
  });
});
