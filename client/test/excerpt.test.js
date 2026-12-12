import { describe, it, expect } from 'vitest';
import { excerpt } from '../src/lib/excerpt.js';

describe('excerpt', () => {
  it('keeps short text and flattens line breaks', () => {
    expect(excerpt('1. Match\n2. Count')).toBe('1. Match 2. Count');
  });
  it('cuts at a sentence end when one is near the limit', () => {
    const t = 'Picked 412 of 430 lines. Remaining 18 lines wait on stock. Forklift battery swapped at 02:40 and more text';
    expect(excerpt(t, 80)).toBe('Picked 412 of 430 lines. Remaining 18 lines wait on stock.');
  });
  it('does not end on a list number', () => {
    const t = '1. Match the delivery note. 2. Count cartons and check for damage. 3. Scan each SKU. 4. Put away';
    expect(excerpt(t, 85)).toBe('1. Match the delivery note. 2. Count cartons and check for damage. 3. Scan each SKU.');
  });
  it('otherwise cuts at a word boundary with an ellipsis', () => {
    expect(excerpt('alpha beta gamma delta epsilon', 14)).toBe('alpha beta…');
  });
});
