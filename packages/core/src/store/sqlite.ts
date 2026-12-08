import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname } from "node:path";
import type { AuthChallenge, AuthSession } from "./memory";
import type {
  AgentRecord,
  AuditEvent,
  AuditReceipt,
  HumanIdentity,
  PaymentRecord,
  SpendingPermission,
} from "../types";

export type WorkspaceSnapshot = {
  humans: HumanIdentity[];
  agents: AgentRecord[];
  permissions: SpendingPermission[];
  payments: PaymentRecord[];
  receipts: AuditReceipt[];
  events: AuditEvent[];
  idempotency: [string, string][];
  challenges: AuthChallenge[];
  sessions: AuthSession[];
};

const TABLES = [
  "humans",
  "agents",
  "permissions",
  "payments",
  "receipts",
  "events",
  "challenges",
  "sessions",
  "idempotency",
] as const;

type SqlStatement = {
  run(...params: Array<string | number | null>): { changes: number };
  all(...params: Array<string | number | null>): Array<Record<string, unknown>>;
};

type SqlDatabase = {
  exec(sql: string): void;
  prepare(sql: string): SqlStatement;
};

let database: SqlDatabase | undefined;
let sqliteUnavailable = false;

function dataDir() {
  if (process.env.AGEPAY_DATA_DIR) return process.env.AGEPAY_DATA_DIR;
  // Local file fallback only. Vercel /tmp is wiped between requests, so hosted
  // workspaces use the private blob store when BLOB_READ_WRITE_TOKEN is set.
  if (process.env.VERCEL) return `${tmpdir()}/agepay`;
  return `${process.cwd()}/.data`;
}

function databasePath() {
  if (process.env.AGEPAY_DATABASE) return process.env.AGEPAY_DATABASE;
  return `${dataDir()}/agepay.sqlite`;
}

function jsonPath() {
  if (process.env.AGEPAY_DATA_FILE) return process.env.AGEPAY_DATA_FILE;
  return `${dataDir()}/agepay.json`;
}

function writableFile(file: string) {
  try {
    mkdirSync(dirname(file), { recursive: true });
    return file;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== "ENOENT" && code !== "EACCES" && code !== "EROFS" && code !== "EPERM") throw error;
    const fallback = `${tmpdir()}/agepay/${file.split("/").pop()}`;
    mkdirSync(dirname(fallback), { recursive: true });
    return fallback;
  }
}

type SqliteModule = { DatabaseSync: new (path: string) => SqlDatabase };

function loadSqliteModule(): SqliteModule | undefined {
  // Turbopack cannot resolve require("node:sqlite"); getBuiltinModule bypasses the bundler.
  const loader = (process as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule;
  return loader?.("node:sqlite") as SqliteModule | undefined;
}

function db(): SqlDatabase | undefined {
  if (database) return database;
  if (sqliteUnavailable) return undefined;
  const sqlite = loadSqliteModule();
  if (!sqlite?.DatabaseSync) {
    sqliteUnavailable = true;
    return undefined;
  }
  const file = writableFile(databasePath());
  database = new sqlite.DatabaseSync(file);
  database.exec(`
    CREATE TABLE IF NOT EXISTS humans (id TEXT PRIMARY KEY, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS agents (id TEXT PRIMARY KEY, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS permissions (id TEXT PRIMARY KEY, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS payments (id TEXT PRIMARY KEY, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS receipts (id TEXT PRIMARY KEY, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS challenges (id TEXT PRIMARY KEY, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS idempotency (key TEXT PRIMARY KEY, payment_id TEXT NOT NULL);
  `);
  return database;
}

function rows(connection: SqlDatabase, table: string): Array<Record<string, unknown>> {
  return connection.prepare(`SELECT * FROM ${table}`).all();
}

export function sqliteHasWorkspace(): boolean {
  const connection = db();
  if (!connection) return false;
  const count = connection.prepare("SELECT COUNT(*) AS count FROM agents").all()[0];
  return Number(count?.count ?? 0) > 0;
}

export function loadWorkspace(): WorkspaceSnapshot | undefined {
  const connection = db();
  if (!connection) return importJson();
  if (!sqliteHasWorkspace()) {
    const imported = importJson();
    if (!imported) return undefined;
    saveWorkspace(imported);
    return imported;
  }
  const idempotency = connection
    .prepare("SELECT key, payment_id FROM idempotency")
    .all()
    .map((row) => [String(row.key), String(row.payment_id)] as [string, string]);
  return {
    humans: bodies(connection, "humans"),
    agents: bodies(connection, "agents"),
    permissions: bodies(connection, "permissions"),
    payments: bodies(connection, "payments"),
    receipts: bodies(connection, "receipts"),
    events: bodies(connection, "events"),
    challenges: bodies(connection, "challenges"),
    sessions: rows(connection, "sessions").map((row) => JSON.parse(String(row.body)) as AuthSession),
    idempotency,
  };
}

export function saveWorkspace(snapshot: WorkspaceSnapshot) {
  const connection = db();
  if (!connection) {
    saveJson(snapshot);
    return;
  }
  connection.exec("BEGIN");
  try {
    for (const table of TABLES) {
      if (table === "idempotency") connection.prepare("DELETE FROM idempotency").run();
      else if (table === "sessions") connection.prepare("DELETE FROM sessions").run();
      else connection.prepare(`DELETE FROM ${table}`).run();
    }
    insert(connection, "humans", snapshot.humans);
    insert(connection, "agents", snapshot.agents);
    insert(connection, "permissions", snapshot.permissions);
    insert(connection, "payments", snapshot.payments);
    insert(connection, "receipts", snapshot.receipts);
    insert(connection, "events", snapshot.events);
    insert(connection, "challenges", snapshot.challenges);
    const sessionInsert = connection.prepare("INSERT INTO sessions (token, body) VALUES (?, ?)");
    for (const session of snapshot.sessions) {
      sessionInsert.run(session.token, JSON.stringify(session));
    }
    const idempotencyInsert = connection.prepare("INSERT INTO idempotency (key, payment_id) VALUES (?, ?)");
    for (const [key, paymentId] of snapshot.idempotency) {
      idempotencyInsert.run(key, paymentId);
    }
    connection.exec("COMMIT");
  } catch (error) {
    connection.exec("ROLLBACK");
    throw error;
  }
}

function insert(connection: SqlDatabase, table: string, items: Array<{ id: string }>) {
  const statement = connection.prepare(`INSERT INTO ${table} (id, body) VALUES (?, ?)`);
  for (const item of items) statement.run(item.id, JSON.stringify(item));
}

function bodies<T>(connection: SqlDatabase, table: string): T[] {
  return rows(connection, table).map((row) => JSON.parse(String(row.body)) as T);
}

function importJson(): WorkspaceSnapshot | undefined {
  const file = jsonPath();
  if (!existsSync(file)) return undefined;
  const snapshot = JSON.parse(readFileSync(file, "utf8")) as Partial<WorkspaceSnapshot>;
  if (!snapshot.agents?.length) return undefined;
  return {
    humans: snapshot.humans ?? [],
    agents: snapshot.agents ?? [],
    permissions: snapshot.permissions ?? [],
    payments: snapshot.payments ?? [],
    receipts: snapshot.receipts ?? [],
    events: snapshot.events ?? [],
    idempotency: snapshot.idempotency ?? [],
    challenges: snapshot.challenges ?? [],
    sessions: snapshot.sessions ?? [],
  };
}

function saveJson(snapshot: WorkspaceSnapshot) {
  const file = writableFile(jsonPath());
  writeFileSync(file, JSON.stringify(snapshot));
}
