import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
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

const require = createRequire(import.meta.url);

type SqlStatement = {
  run(...params: Array<string | number | null>): { changes: number };
  all(...params: Array<string | number | null>): Array<Record<string, unknown>>;
};

type SqlDatabase = {
  exec(sql: string): void;
  prepare(sql: string): SqlStatement;
};

let database: SqlDatabase | undefined;

function databasePath() {
  if (process.env.AGEPAY_DATABASE) return process.env.AGEPAY_DATABASE;
  return `${process.cwd()}/.data/agepay.sqlite`;
}

function jsonPath() {
  if (process.env.AGEPAY_DATA_FILE) return process.env.AGEPAY_DATA_FILE;
  return `${process.cwd()}/.data/agepay.json`;
}

function db() {
  if (database) return database;
  const file = databasePath();
  mkdirSync(dirname(file), { recursive: true });
  const sqlite = require("node:sqlite") as { DatabaseSync: new (path: string) => SqlDatabase };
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

function rows(table: string): Array<Record<string, unknown>> {
  return db().prepare(`SELECT * FROM ${table}`).all();
}

export function sqliteHasWorkspace(): boolean {
  const count = db().prepare("SELECT COUNT(*) AS count FROM agents").all()[0];
  return Number(count?.count ?? 0) > 0;
}

export function loadWorkspace(): WorkspaceSnapshot | undefined {
  const connection = db();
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
    humans: bodies("humans"),
    agents: bodies("agents"),
    permissions: bodies("permissions"),
    payments: bodies("payments"),
    receipts: bodies("receipts"),
    events: bodies("events"),
    challenges: bodies("challenges"),
    sessions: rows("sessions").map((row) => JSON.parse(String(row.body)) as AuthSession),
    idempotency,
  };
}

export function saveWorkspace(snapshot: WorkspaceSnapshot) {
  const connection = db();
  connection.exec("BEGIN");
  try {
    for (const table of TABLES) {
      if (table === "idempotency") connection.prepare("DELETE FROM idempotency").run();
      else if (table === "sessions") connection.prepare("DELETE FROM sessions").run();
      else connection.prepare(`DELETE FROM ${table}`).run();
    }
    insert("humans", snapshot.humans);
    insert("agents", snapshot.agents);
    insert("permissions", snapshot.permissions);
    insert("payments", snapshot.payments);
    insert("receipts", snapshot.receipts);
    insert("events", snapshot.events);
    insert("challenges", snapshot.challenges);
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

function insert(table: string, items: Array<{ id: string }>) {
  const statement = db().prepare(`INSERT INTO ${table} (id, body) VALUES (?, ?)`);
  for (const item of items) statement.run(item.id, JSON.stringify(item));
}

function bodies<T>(table: string): T[] {
  return rows(table).map((row) => JSON.parse(String(row.body)) as T);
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
