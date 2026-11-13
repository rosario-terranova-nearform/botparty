import { eq, sql } from "drizzle-orm";
import { connection } from "next/server";
import { DEFAULT_AGENTS } from "@/lib/agents/defaults";
import { db } from "@/lib/db";
import { agents } from "@/lib/db/schema";

// Upsert dei 5 agenti default per nome (case-insensitive): chi esiste viene
// riportato ai valori originali (emoji, colore, prompt, loquacità, modello),
// chi manca viene ricreato. Gli agenti custom non vengono toccati.
export async function POST() {
  await connection();
  db.transaction((tx) => {
    for (const defaults of DEFAULT_AGENTS) {
      const existing = tx
        .select()
        .from(agents)
        .where(sql`lower(${agents.name}) = lower(${defaults.name})`)
        .get();

      if (existing) {
        tx.update(agents).set(defaults).where(eq(agents.id, existing.id)).run();
      } else {
        tx.insert(agents).values(defaults).run();
      }
    }
  });

  const list = db
    .select()
    .from(agents)
    .orderBy(sql`lower(${agents.name})`)
    .all();
  return Response.json({ data: list });
}
