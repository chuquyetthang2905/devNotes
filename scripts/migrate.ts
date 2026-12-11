import { existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

function loadEnvIfPresent(): void {
  for (const filename of [".env.local", ".env"]) {
    const filePath = resolve(process.cwd(), filename);
    if (existsSync(filePath) && typeof process.loadEnvFile === "function") {
      process.loadEnvFile(filePath);
    }
  }
}

function main(): void {
  loadEnvIfPresent();

  const dbPath = process.env.DATABASE_PATH;
  if (!dbPath) {
    console.error("ERROR: DATABASE_PATH environment variable is required.");
    process.exit(1);
  }

  if (dbPath !== ":memory:") {
    mkdirSync(dirname(dbPath), { recursive: true });
  }

  const migrationsFolder = resolve(process.cwd(), "src/db/migrations");
  const sqlite = new Database(dbPath);

  try {
    sqlite.pragma("journal_mode = WAL");
    sqlite.pragma("foreign_keys = ON");
    sqlite.pragma("busy_timeout = 5000");

    const db = drizzle(sqlite);
    migrate(db, { migrationsFolder });
    console.log(`Migrations applied successfully to ${dbPath}`);
  } finally {
    sqlite.close();
  }
}

main();
