import fs from 'node:fs';
import path from 'node:path';
import knexFactory from 'knex';

export async function createDb(config) {
  const filename = config.connection?.filename;
  if (filename && filename !== ':memory:') {
    fs.mkdirSync(path.dirname(filename), { recursive: true });
  }
  const knex = knexFactory(config);
  if (config.client === 'better-sqlite3') {
    // WAL gives better concurrency for a small web app; foreign keys on for safety.
    await knex.raw('PRAGMA journal_mode = WAL');
    await knex.raw('PRAGMA foreign_keys = ON');
  }
  await migrate(knex);
  return knex;
}

/** Idempotent schema setup that works on both SQLite and MySQL. */
export async function migrate(knex) {
  const exists = await knex.schema.hasTable('notes');
  if (exists) return;
  await knex.schema.createTable('notes', (t) => {
    t.increments('id').primary();
    t.string('title', 120).notNullable();
    t.text('content').notNullable();
    t.string('category', 20).notNullable().defaultTo('general');
    t.string('priority', 10).notNullable().defaultTo('normal');
    t.boolean('pinned').notNullable().defaultTo(false);
    // ISO-8601 strings set by the app: identical behaviour on SQLite and MySQL.
    t.string('created_at', 30).notNullable();
    t.string('updated_at', 30).notNullable();
    t.index(['category']);
    t.index(['updated_at']);
  });
}
