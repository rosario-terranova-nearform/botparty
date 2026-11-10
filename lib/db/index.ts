import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

// Singleton su globalThis: in dev l'hot-reload di Next.js riesegue i moduli
// e aprirebbe una nuova connessione a ogni refresh. I route handlers che
// usano `db` devono restare dinamici (niente cache lato Next).
const globalForDb = globalThis as unknown as { sqlite?: Database.Database };

const sqlite =
  globalForDb.sqlite ??
  (() => {
    const client = new Database("botparty.db");
    client.pragma("journal_mode = WAL");
    client.pragma("foreign_keys = ON");
    return client;
  })();

if (process.env.NODE_ENV !== "production") {
  globalForDb.sqlite = sqlite;
}

export const db = drizzle(sqlite, { schema });
export { schema };
