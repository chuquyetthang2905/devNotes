import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { env } from "@/lib/env";
import * as schema from "./schema";

export type DbClient = BetterSQLite3Database<typeof schema>;

interface GlobalWithDb {
  __devnotesSqlite?: Database.Database;
  __devnotesDb?: DbClient;
}

const globalForDb = globalThis as unknown as GlobalWithDb;

function createSqliteConnection(): Database.Database {
  const dbPath = env.DATABASE_PATH;
  if (dbPath !== ":memory:") {
    mkdirSync(dirname(dbPath), { recursive: true });
  }

  const sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  return sqlite;
}

export function getSqlite(): Database.Database {
  if (!globalForDb.__devnotesSqlite) {
    globalForDb.__devnotesSqlite = createSqliteConnection();
  }
  return globalForDb.__devnotesSqlite;
}

export function getDb(): DbClient {
  if (!globalForDb.__devnotesDb) {
    globalForDb.__devnotesDb = drizzle(getSqlite(), { schema });
  }
  return globalForDb.__devnotesDb;
}

export const db: DbClient = getDb();
