import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import cors from 'cors';
import { createNotesRepository } from './notesRepository.js';
import { noteInput, notePatch, listQuery, idParam } from './validation.js';
import { HttpError, notFound, validationError } from './errors.js';
import { createBriefingService } from './summary.js';

function parse(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) throw validationError(result.error);
  return result.data;
}

const parseId = (raw) => {
  const r = idParam.safeParse(raw);
  if (!r.success) throw new HttpError(400, 'INVALID_ID', 'Note id must be a positive integer');
  return r.data;
};

export function createApp({ db, staticDir, corsOrigin, briefing = createBriefingService() } = {}) {
  const notes = createNotesRepository(db);
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { 'img-src': ["'self'", 'data:'], 'upgrade-insecure-requests': null },
      },
    }),
  );
  app.use(compression());
  if (corsOrigin) app.use('/api', cors({ origin: corsOrigin.split(',') }));
  app.use(express.json({ limit: '100kb' }));

  const api = express.Router();

  api.get('/health', async (_req, res) => {
    await db.raw('select 1');
    res.json({ status: 'ok', db: db.client.config.client, time: new Date().toISOString() });
  });

  api.get('/notes', async (req, res) => {
    res.json(await notes.list(parse(listQuery, req.query)));
  });

  // Declared before /notes/:id so "stats" is not treated as an id.
  api.get('/notes/stats', async (_req, res) => {
    res.json(await notes.stats());
  });

  // Start-of-shift briefing: Claude when ANTHROPIC_API_KEY is set, rule-based otherwise.
  api.get('/briefing', async (_req, res) => {
    const { data } = await notes.list({ sort: 'updated', limit: 500, offset: 0 });
    res.json(await briefing(data));
  });

  api.get('/notes/:id', async (req, res) => {
    const note = await notes.get(parseId(req.params.id));
    if (!note) throw notFound('Note');
    res.json(note);
  });

  api.post('/notes', async (req, res) => {
    const note = await notes.create(parse(noteInput, req.body ?? {}));
    res.status(201).location(`/api/notes/${note.id}`).json(note);
  });

  api.put('/notes/:id', async (req, res) => {
    const id = parseId(req.params.id);
    const note = await notes.update(id, parse(noteInput, req.body ?? {}));
    if (!note) throw notFound('Note');
    res.json(note);
  });

  api.patch('/notes/:id', async (req, res) => {
    const id = parseId(req.params.id);
    const note = await notes.update(id, parse(notePatch, req.body ?? {}));
    if (!note) throw notFound('Note');
    res.json(note);
  });

  api.delete('/notes/:id', async (req, res) => {
    const removed = await notes.remove(parseId(req.params.id));
    if (!removed) throw notFound('Note');
    res.status(204).end();
  });

  api.use((_req, _res) => {
    throw new HttpError(404, 'NOT_FOUND', 'Endpoint not found');
  });

  app.use('/api', api);

  // In production the API also serves the built Vue app (one container, one URL).
  if (staticDir && fs.existsSync(staticDir)) {
    app.use(express.static(staticDir, { maxAge: '1h', index: false }));
    app.get('/{*splat}', (_req, res) => res.sendFile(path.join(staticDir, 'index.html')));
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') {
      err = new HttpError(400, 'INVALID_JSON', 'Request body is not valid JSON');
    } else if (err.type === 'entity.too.large') {
      err = new HttpError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
    }
    if (!(err instanceof HttpError)) {
      console.error(err);
      err = new HttpError(500, 'INTERNAL_ERROR', 'Something went wrong');
    }
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
  });

  return app;
}
