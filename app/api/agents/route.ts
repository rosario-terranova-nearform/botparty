import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { pickAgentColor } from "@/lib/agents/defaults";
import { findAgentByNameCI, isUniqueViolation } from "@/lib/agents/queries";
import { jsonError, zodErrorMessage } from "@/lib/api";
import { db } from "@/lib/db";
import { agents } from "@/lib/db/schema";
import { agentCreateSchema } from "@/lib/validation";

// Lista degli agenti ordinata per nome (case-insensitive).
// `connection()`: con cacheComponents i driver sync come better-sqlite3
// verrebbero eseguiti in prerendering; il DB va letto a ogni richiesta.
export async function GET() {
  await connection();
  const list = db
    .select()
    .from(agents)
    .orderBy(sql`lower(${agents.name})`)
    .all();
  return Response.json({ data: list });
}

// Crea un agente. 409 se il nome è già preso (anche con case diverso);
// se il colore è omesso viene assegnato il primo libero della palette.
export async function POST(request: Request) {
  await connection();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "validation_error", "Invalid JSON body.");
  }

  const parsed = agentCreateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, "validation_error", zodErrorMessage(parsed.error));
  }

  const input = parsed.data;

  if (findAgentByNameCI(input.name)) {
    return jsonError(409, "name_conflict", `An agent named "${input.name}" already exists.`);
  }

  const usedColors = db
    .select({ color: agents.color })
    .from(agents)
    .all()
    .map((row) => row.color);
  const color = input.color ?? pickAgentColor(usedColors);

  try {
    const created = db
      .insert(agents)
      .values({ ...input, color })
      .returning()
      .get();
    return Response.json({ data: created }, { status: 201 });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return jsonError(409, "name_conflict", `An agent named "${input.name}" already exists.`);
    }
    throw error;
  }
}
