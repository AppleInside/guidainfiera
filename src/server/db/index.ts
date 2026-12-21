import 'server-only';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema';

const { Pool } = pg;
type Database = NodePgDatabase<typeof schema> & { $client: pg.Pool };

function createDb(): Database {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL mancante: configura il database (Supabase).');
  }
  const isLocal = /@(localhost|127\.0\.0\.1)(:|\/)/.test(connectionString);
  const pool = new Pool({
    connectionString,
    // Supabase richiede SSL; in serverless poche connessioni per istanza.
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
    max: 3,
    idleTimeoutMillis: 10_000,
  });
  return drizzle(pool, { schema });
}

const globalForDb = globalThis as unknown as { __guidainfieraDb?: Database };

/** Connessione creata alla prima query (non durante la build). */
function getDb(): Database {
  globalForDb.__guidainfieraDb ??= createDb();
  return globalForDb.__guidainfieraDb;
}

export const db = new Proxy({} as Database, {
  get(_target, prop) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});

export * from './schema';
