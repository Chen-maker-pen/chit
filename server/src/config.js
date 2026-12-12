import path from 'node:path';

/**
 * Build the Knex configuration from environment variables.
 * SQLite is the default (zero setup). Set DB_CLIENT=mysql plus the
 * MYSQL_* variables (or DATABASE_URL) to run the exact same code on MySQL.
 */
export function dbConfigFromEnv(env = process.env) {
  const client = (env.DB_CLIENT || 'sqlite').toLowerCase();

  if (client === 'mysql') {
    return {
      client: 'mysql2',
      connection: env.DATABASE_URL || {
        host: env.MYSQL_HOST || '127.0.0.1',
        port: Number(env.MYSQL_PORT || 3306),
        user: env.MYSQL_USER || 'chit',
        password: env.MYSQL_PASSWORD || 'chit',
        database: env.MYSQL_DATABASE || 'chit',
      },
      pool: { min: 0, max: 10 },
    };
  }

  const filename = env.SQLITE_FILE || path.resolve(process.cwd(), 'data', 'chit.sqlite');
  return {
    client: 'better-sqlite3',
    connection: { filename },
    useNullAsDefault: true,
  };
}
