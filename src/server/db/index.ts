import 'server-only';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema';

const { Pool } = pg;
type Database = NodePgDatabase<typeof schema> & { $client: pg.Pool };

/**
 * Reads a postgres:// address into pg options. The password is taken verbatim
 * between the first ':' and the LAST '@', so special characters (@ : / ? # %)
 * work whether or not they were percent-encoded. Query parameters are dropped:
 * sslmode would override the ssl option below and reject Supabase's certificate chain.
 */
export function parseDatabaseUrl(raw: string): pg.PoolConfig {
  const match = /^postgres(?:ql)?:\/\/(.*)$/i.exec(raw.trim());
  if (!match) throw new Error('DATABASE_URL non valida: deve iniziare con postgresql://');
  const rest = match[1];
  const at = rest.lastIndexOf('@');
  const userInfo = at >= 0 ? rest.slice(0, at) : '';
  const hostPart = (at >= 0 ? rest.slice(at + 1) : rest).split('?')[0].split('#')[0];
  const colon = userInfo.indexOf(':');
  const decode = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };
  const slash = hostPart.indexOf('/');
  const hostPort = slash >= 0 ? hostPart.slice(0, slash) : hostPart;
  const database = slash >= 0 ? decode(hostPart.slice(slash + 1)) || undefined : undefined;
  const portMatch = /^(.*):(\d+)$/.exec(hostPort);
  return {
    user: decode(colon >= 0 ? userInfo.slice(0, colon) : userInfo) || undefined,
    password: colon >= 0 ? decode(userInfo.slice(colon + 1)) : undefined,
    host: portMatch ? portMatch[1] : hostPort,
    port: portMatch ? Number(portMatch[2]) : 5432,
    database,
  };
}

function createDb(): Database {
  // DATABASE_URL first; POSTGRES_URL is what the Supabase integration for Vercel creates by itself.
  const raw = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!raw) {
    throw new Error('DATABASE_URL mancante: configura il database (Supabase).');
  }
  const config = parseDatabaseUrl(raw);
  const isLocal = config.host === 'localhost' || config.host === '127.0.0.1';
  const pool = new Pool({
    ...config,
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
