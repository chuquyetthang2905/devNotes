import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import argon2 from "argon2";
import Database from "better-sqlite3";

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function loadEnvIfPresent(): void {
  for (const baseDir of [process.cwd(), PROJECT_ROOT]) {
    for (const filename of [".env.local", ".env"]) {
      const filePath = resolve(baseDir, filename);
      if (existsSync(filePath) && typeof process.loadEnvFile === "function") {
        process.loadEnvFile(filePath);
      }
    }
  }
}

function parseArgs(): { username?: string; password?: string } {
  const args = process.argv.slice(2);
  let username: string | undefined;
  let password: string | undefined;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if ((arg === "--username" || arg === "-u") && args[i + 1]) {
      username = args[++i];
    } else if ((arg === "--password" || arg === "-p") && args[i + 1]) {
      password = args[++i];
    }
  }

  return { username, password };
}

async function main(): Promise<void> {
  loadEnvIfPresent();

  const rawDbPath = process.env.DATABASE_PATH;
  if (!rawDbPath) {
    console.error("ERROR: DATABASE_PATH environment variable is required.");
    process.exit(1);
  }
  const dbPath = rawDbPath === ":memory:" ? rawDbPath : resolve(PROJECT_ROOT, rawDbPath);

  let { username, password } = parseArgs();

  if (!username || !password) {
    const rl = createInterface({ input, output });
    try {
      if (!username) {
        username = (await rl.question("Username: ")).trim();
      }
      if (!password) {
        password = (await rl.question("Password (min 8 chars): ")).trim();
      }
    } finally {
      rl.close();
    }
  }

  if (!username || username.length < 2) {
    console.error("ERROR: Username must be at least 2 characters.");
    process.exit(1);
  }

  if (!password || password.length < 8) {
    console.error("ERROR: Password must be at least 8 characters.");
    process.exit(1);
  }

  if (dbPath !== ":memory:") {
    mkdirSync(dirname(dbPath), { recursive: true });
  }

  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });

  const sqlite = new Database(dbPath);
  try {
    sqlite.pragma("journal_mode = WAL");
    sqlite.pragma("foreign_keys = ON");

    const existing = sqlite
      .prepare("SELECT id FROM users WHERE username = ?")
      .get(username) as { id: string } | undefined;

    if (existing) {
      sqlite
        .prepare("UPDATE users SET password_hash = ? WHERE id = ?")
        .run(passwordHash, existing.id);
      // Invalidate existing sessions on password change
      sqlite.prepare("DELETE FROM sessions WHERE user_id = ?").run(existing.id);
      console.log(`Updated password for user "${username}". Existing sessions revoked.`);
    } else {
      const id = randomUUID();
      const now = Date.now();
      sqlite
        .prepare(
          "INSERT INTO users (id, username, password_hash, created_at) VALUES (?, ?, ?, ?)",
        )
        .run(id, username, passwordHash, now);
      console.log(`Created user "${username}".`);
    }
  } finally {
    sqlite.close();
  }
}

void main();
