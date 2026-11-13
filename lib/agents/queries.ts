import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { agents, type Agent } from "@/lib/db/schema";

// Lookup per nome case-insensitive: il nome è il meccanismo di tagging
// (@Nome), quindi "vipera" e "Vipera" sono lo stesso agente. Passare
// excludeId per ignorare l'agente corrente durante un update.
export function findAgentByNameCI(name: string, excludeId?: string): Agent | undefined {
  const matches = db
    .select()
    .from(agents)
    .where(sql`lower(${agents.name}) = lower(${name})`)
    .all();
  return matches.find((agent) => agent.id !== excludeId);
}

// Rileva la violazione del vincolo UNIQUE di SQLite (rete di sicurezza oltre
// al controllo applicativo case-insensitive, utile in caso di race).
export function isUniqueViolation(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const code = (error as { code?: string }).code;
  return (
    code === "SQLITE_CONSTRAINT_UNIQUE" ||
    error.message.includes("UNIQUE constraint failed")
  );
}
