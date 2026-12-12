import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createDb } from '../src/db.js';
import { seedIfEmpty } from '../src/seed.js';
import { ruleBasedBriefing, createBriefingService, createAiSummarizer, selectNotes } from '../src/summary.js';

const note = (id, over = {}) => ({
  id, title: `Note ${id}`, content: 'Something happened.', category: 'general', priority: 'normal',
  pinned: false, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: `2026-01-0${id}T00:00:00.000Z`, ...over,
});

describe('rule-based briefing', () => {
  it('puts high-priority incidents first and links note ids', () => {
    const b = ruleBasedBriefing([
      note(1, { category: 'stock', title: 'Short wrap' }),
      note(2, { category: 'incident', priority: 'high', title: 'Dock plate bent', content: 'Bent while loading DO-88412. Use bay 4.' }),
    ]);
    expect(b.watchItems[0]).toMatchObject({ severity: 'high', noteIds: [2] });
    expect(b.watchItems[0].detail).toBe('Bent while loading DO-88412.');
    expect(b.watchItems[0].title).toBe('Dock plate bent');
    expect(b.headline).toBe('1 urgent item this shift. Start with “Dock plate bent”.');
  });

  it('flags records mentioned in several notes', () => {
    const b = ruleBasedBriefing([note(1, { content: 'Bin A-03-2 blocked.' }), note(2, { content: 'Still A-03-2.' })]);
    expect(b.watchItems).toContainEqual(expect.objectContaining({ title: 'Watch A-03-2', noteIds: [1, 2] }));
  });

  it('does not repeat a record whose notes are already listed', () => {
    const b = ruleBasedBriefing([
      note(1, { category: 'incident', content: 'Bin A-03-2 blocked.' }),
      note(2, { category: 'stock', content: 'Still A-03-2.' }),
    ]);
    expect(b.watchItems.map((i) => i.title)).not.toContain('Watch A-03-2');
  });

  it('handles an empty log', () => {
    expect(ruleBasedBriefing([])).toEqual({ headline: expect.stringMatching(/No notes yet/), watchItems: [] });
  });

  it('selects pinned and high-priority notes first', () => {
    const picked = selectNotes([note(1), note(2, { priority: 'high' }), note(3, { pinned: true })], 2);
    expect(picked.map((n) => n.id)).toEqual([3, 2]);
  });
});

describe('AI briefing', () => {
  const fakeClient = (impl) => ({ messages: { parse: vi.fn(impl) } });
  const parsed = { headline: 'Dock 3 is out.', watchItems: [{ severity: 'high', title: 'Use bay 4', detail: 'Plate bent.', noteIds: [1, 999] }] };

  it('calls Claude with structured output and drops unknown note ids', async () => {
    const client = fakeClient(async () => ({ stop_reason: 'end_turn', parsed_output: structuredClone(parsed) }));
    const summarize = createAiSummarizer({ client, model: 'claude-opus-5-5' });
    const out = await summarize([note(1)]);
    expect(out.watchItems[0].noteIds).toEqual([1]);
    const [params] = client.messages.parse.mock.calls[0];
    expect(params.model).toBe('claude-opus-5-5');
    expect(params.output_config.format.type).toBe('json_schema');
    expect(params.messages[0].content).toContain('"id":1');
  });

  it('falls back to rules when the AI call fails', async () => {
    const service = createBriefingService({ aiSummarize: async () => { throw new Error('boom'); } });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const out = await service([note(1, { category: 'incident' })]);
    expect(out).toMatchObject({ source: 'rules', fallbackReason: 'ai_error' });
    expect(out.watchItems.length).toBeGreaterThan(0);
  });

  it('does not retry a failing AI on every request', async () => {
    let clock = 0;
    const aiSummarize = vi.fn(async () => { throw new Error('down'); });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const service = createBriefingService({ aiSummarize, now: () => clock });
    await service([note(1)]);
    await service([note(1)]);
    expect(aiSummarize).toHaveBeenCalledTimes(1);
    clock += 61 * 1000;
    await service([note(1)]);
    expect(aiSummarize).toHaveBeenCalledTimes(2);
  });

  it('caches the AI result until the notes change', async () => {
    const aiSummarize = vi.fn(async () => structuredClone(parsed));
    const service = createBriefingService({ aiSummarize });
    await service([note(1)]);
    await service([note(1)]);
    expect(aiSummarize).toHaveBeenCalledTimes(1);
    await service([note(1, { updatedAt: '2026-02-01T00:00:00.000Z' })]);
    expect(aiSummarize).toHaveBeenCalledTimes(2);
  });
});

describe('GET /api/briefing', () => {
  let db;
  beforeEach(async () => {
    db = await createDb({ client: 'better-sqlite3', connection: { filename: ':memory:' }, useNullAsDefault: true });
  });
  afterEach(() => db.destroy());

  it('returns a rule-based briefing when no AI is configured', async () => {
    await seedIfEmpty(db);
    const res = await request(createApp({ db })).get('/api/briefing');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ source: 'rules', basedOn: 5, totalNotes: 5 });
    expect(res.body.watchItems[0].severity).toBe('high');
  });
});
