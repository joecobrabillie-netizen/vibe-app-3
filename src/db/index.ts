import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';
import { formatSafePgError, isTransientPgError } from '../logic/dbResilience.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    // Neon (hébergement gratuit) exige une connexion TLS : activée via SQL_SSL=true.
    const useSsl = process.env['SQL_SSL'] === 'true';
    global._postgresPool = new Pool({
      host: process.env['SQL_HOST'],
      user: process.env['SQL_USER'],
      password: process.env['SQL_PASSWORD'],
      database: process.env['SQL_DB_NAME'],
      max: 10,
      idleTimeoutMillis: 20000,
      allowExitOnIdle: true,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      connectionTimeoutMillis: 15000,
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    });

    global._postgresPool.on('error', (err) => {
      if (isTransientPgError(err)) {
        // Cloud SQL Developer edition scales to zero and closes idle sockets;
        // pg.Pool discards dead idle clients automatically and reconnects on demand.
        return;
      }
      console.error('SQL pool error:', formatSafePgError(err));
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
