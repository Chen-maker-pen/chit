import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createDb } from '../src/db.js';
import { dbConfigFromEnv } from '../src/config.js';

// Runs on in-memory SQLite by default; DB_CLIENT=mysql runs the same suite on MySQL.
const useMysql = process.env.DB_CLIENT === 'mysql';

let db;
let app;

beforeEach(async () => {
  db = await createDb(
    useMysql ? dbConfigFromEnv() : { client: 'better-sqlite3', connection: { filename: ':memory:' }, useNullAsDefault: true },
  );
  if (useMysql) await db('notes').truncate();
  app = createApp({ db });
});
afterEach(() => db.destroy());

const make = (overrides = {}) =>
  request(app)
    .post('/api/notes')
    .send({ title: 'Handover', content: 'All good on SO-10001', ...overrides });

describe('POST /api/notes', () => {
  it('creates a note with defaults and returns 201 + Location', async () => {
    const res = await make();
    expect(res.status).toBe(201);
    expect(res.headers.location).toBe(`/api/notes/${res.body.id}`);
    expect(res.body).toMatchObject({
      title: 'Handover',
      content: 'All good on SO-10001',
      category: 'general',
      priority: 'normal',
      pinned: false,
    });
    expect(res.body.createdAt).toBe(res.body.updatedAt);
  });

  it('trims whitespace', async () => {
    const res = await make({ title: '  Spaced  ', content: '  body  ' });
    expect(res.body.title).toBe('Spaced');
    expect(res.body.content).toBe('body');
  });

  it.each([
    [{ title: '' }, 'title'],
    [{ title: '   ' }, 'title'],
    [{ title: 'x'.repeat(121) }, 'title'],
    [{ content: '' }, 'content'],
    [{ content: 'x'.repeat(20001) }, 'content'],
    [{ category: 'party' }, 'category'],
    [{ priority: 'urgent' }, 'priority'],
    [{ pinned: 'yes' }, 'pinned'],
    [{ title: 42 }, 'title'],
  ])('rejects invalid input %j', async (overrides, field) => {
    const res = await make(overrides);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toHaveProperty(field);
  });

  it('rejects unknown fields so clients cannot set id or timestamps', async () => {
    const res = await make({ id: 999, createdAt: '2000-01-01' });
    expect(res.status).toBe(400);
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await request(app).post('/api/notes').set('Content-Type', 'application/json').send('{"title":');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });
});

describe('GET /api/notes', () => {
  beforeEach(async () => {
    await make({ title: 'Alpha', content: 'forklift check', category: 'sop' });
    await make({ title: 'Bravo', content: 'Bin A-03-2 blocked', category: 'incident', priority: 'high' });
    await make({ title: 'Charlie', content: '100% done_today', pinned: true });
  });

  it('lists all notes, pinned first', async () => {
    const res = await request(app).get('/api/notes');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(3);
    expect(res.body.data[0].title).toBe('Charlie');
  });

  it('searches title and content case-insensitively', async () => {
    const res = await request(app).get('/api/notes').query({ q: 'FORKLIFT' });
    expect(res.body.data.map((n) => n.title)).toEqual(['Alpha']);
  });

  it('treats % and _ in search as literal characters', async () => {
    const res = await request(app).get('/api/notes').query({ q: '100%' });
    expect(res.body.total).toBe(1);
    const bang = await request(app).get('/api/notes').query({ q: '!' });
    expect(bang.body.total).toBe(0);
    const none = await request(app).get('/api/notes').query({ q: 'done_' });
    expect(none.body.total).toBe(1);
    const literal = await request(app).get('/api/notes').query({ q: '_' });
    expect(literal.body.total).toBe(1);
  });

  it('filters by category and priority', async () => {
    const res = await request(app).get('/api/notes').query({ category: 'incident' });
    expect(res.body.data.map((n) => n.title)).toEqual(['Bravo']);
    const high = await request(app).get('/api/notes').query({ priority: 'high' });
    expect(high.body.total).toBe(1);
  });

  it('sorts by title and paginates', async () => {
    const res = await request(app).get('/api/notes').query({ sort: 'title', limit: 1, offset: 1 });
    expect(res.body.total).toBe(3);
    // Pinned (Charlie) always first, then alphabetical.
    expect(res.body.data.map((n) => n.title)).toEqual(['Alpha']);
  });

  it('rejects bad query params', async () => {
    const res = await request(app).get('/api/notes').query({ category: 'nope' });
    expect(res.status).toBe(400);
  });

  it('returns stats', async () => {
    const res = await request(app).get('/api/notes/stats');
    expect(res.body).toEqual({ total: 3, byCategory: { sop: 1, incident: 1, general: 1 }, highPriority: 1 });
  });
});

describe('GET /api/notes/:id', () => {
  it('returns a note', async () => {
    const { body } = await make();
    const res = await request(app).get(`/api/notes/${body.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual(body);
  });

  it('returns 404 for a missing note and 400 for a bad id', async () => {
    expect((await request(app).get('/api/notes/9999')).status).toBe(404);
    expect((await request(app).get('/api/notes/abc')).status).toBe(400);
    expect((await request(app).get('/api/notes/-1')).status).toBe(400);
  });
});

describe('PUT /api/notes/:id', () => {
  it('replaces a note and bumps updatedAt', async () => {
    const { body: created } = await make();
    await new Promise((r) => setTimeout(r, 5));
    const res = await request(app)
      .put(`/api/notes/${created.id}`)
      .send({ title: 'New', content: 'Changed', category: 'stock', priority: 'high', pinned: true });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: created.id, title: 'New', content: 'Changed', category: 'stock', pinned: true });
    expect(res.body.createdAt).toBe(created.createdAt);
    expect(res.body.updatedAt > created.updatedAt).toBe(true);
  });

  it('validates and 404s', async () => {
    const { body } = await make();
    expect((await request(app).put(`/api/notes/${body.id}`).send({ title: '' })).status).toBe(400);
    expect((await request(app).put('/api/notes/9999').send({ title: 'a', content: 'b' })).status).toBe(404);
  });
});

describe('PATCH /api/notes/:id', () => {
  it('updates only the given fields', async () => {
    const { body } = await make({ priority: 'high' });
    const res = await request(app).patch(`/api/notes/${body.id}`).send({ pinned: true });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ pinned: true, priority: 'high', title: 'Handover' });
  });

  it('rejects an empty patch', async () => {
    const { body } = await make();
    expect((await request(app).patch(`/api/notes/${body.id}`).send({})).status).toBe(400);
  });
});

describe('DELETE /api/notes/:id', () => {
  it('deletes a note, then 404s', async () => {
    const { body } = await make();
    expect((await request(app).delete(`/api/notes/${body.id}`)).status).toBe(204);
    expect((await request(app).get(`/api/notes/${body.id}`)).status).toBe(404);
    expect((await request(app).delete(`/api/notes/${body.id}`)).status).toBe(404);
  });
});

describe('misc', () => {
  it('health check reports db', async () => {
    const res = await request(app).get('/api/health');
    expect(res.body).toMatchObject({ status: 'ok', db: useMysql ? 'mysql2' : 'better-sqlite3' });
  });

  it('unknown API routes return JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
