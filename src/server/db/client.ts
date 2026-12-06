import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite, type PgliteDatabase } from "drizzle-orm/pglite";
import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import path from "node:path";
import fs from "node:fs";
import * as schema from "./schema";

export type AppDatabase =
  | PgliteDatabase<typeof schema>
  | NodePgDatabase<typeof schema>;

interface DbSingleton {
  db: AppDatabase;
  execRaw: (sql: string) => Promise<void>;
  initialized: boolean;
  initPromise: Promise<void> | null;
}

const globalForDb = globalThis as unknown as {
  __procureflowDb?: DbSingleton;
};

function createDbSingleton(): DbSingleton {
  const mode = process.env.DB_MODE || "pglite";

  if (mode === "postgres" && process.env.DATABASE_URL) {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const db = drizzlePg(pool, { schema });
    return {
      db,
      execRaw: async (sql: string) => {
        await pool.query(sql);
      },
      initialized: false,
      initPromise: null,
    };
  }

  const isTest = process.env.NODE_ENV === "test" || process.env.VITEST === "true";
  let pglite: PGlite;

  if (isTest || process.env.PGLITE_DATA_DIR === "memory://") {
    pglite = new PGlite();
  } else {
    const dataDir = path.resolve(
      process.cwd(),
      process.env.PGLITE_DATA_DIR || ".data/pglite"
    );
    fs.mkdirSync(dataDir, { recursive: true });
    pglite = new PGlite(dataDir);
  }

  const db = drizzlePglite(pglite, { schema });
  return {
    db,
    execRaw: async (sql: string) => {
      await pglite.exec(sql);
    },
    initialized: false,
    initPromise: null,
  };
}

export function getDbSingleton(): DbSingleton {
  if (!globalForDb.__procureflowDb) {
    globalForDb.__procureflowDb = createDbSingleton();
  }
  return globalForDb.__procureflowDb;
}

export const db: AppDatabase = new Proxy({} as AppDatabase, {
  get(_target, prop) {
    const instance = getDbSingleton().db as unknown as Record<string | symbol, unknown>;
    const value = instance[prop];
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export async function execRawSql(sql: string): Promise<void> {
  await getDbSingleton().execRaw(sql);
}

export function resetDbForTests(): void {
  globalForDb.__procureflowDb = undefined;
}
