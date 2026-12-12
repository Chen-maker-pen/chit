import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { createDb } from './db.js';
import { dbConfigFromEnv } from './config.js';
import { seedIfEmpty } from './seed.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 3000);

const db = await createDb(dbConfigFromEnv());
if (process.env.SEED !== 'false') await seedIfEmpty(db);

const app = createApp({
  db,
  staticDir: process.env.STATIC_DIR || path.resolve(here, '../../client/dist'),
  corsOrigin: process.env.CORS_ORIGIN,
});

const server = app.listen(port, () => {
  console.log(`Chit API listening on http://localhost:${port} (db: ${db.client.config.client})`);
});

const shutdown = async () => {
  server.close();
  await db.destroy();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
