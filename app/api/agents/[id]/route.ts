import { and, eq } from "drizzle-orm";
import { connection } from "next/server";
import { findAgentByNameCI, isUniqueViolation } from "@/lib/agents/queries";
import { jsonError, zodErrorMessage } from "@/lib/api";
import { db } from "@/lib/db";
import { agents, conversations } from "@/lib/db/schema";
import { agentUpdateSchema } from "@/lib/validation";

type RouteParams = { params: Promise<{ id: string }> };

// Aggiorna i campi di un agente (validazioni identiche alla create;
// 409 se il nuovo nome è già preso da un altro agente).
export async function PATCH(request: Request, { params }: RouteParams) {
  await connection();
  const { id } = await params;

  const existing = db.select().from(agents).where(eq(agents.id, id)).get();
  if (!existing) {
    return jsonError(404, "agent_not_found", `No agent with id "${id}".`);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "validation_error", "Invalid JSON body.");
  }

  const parsed = agentUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, "validation_error", zodErrorMessage(parsed.error));
  }

  const input = parsed.data;

  if (Object.keys(input).length === 0) {
    return Response.json({ data: existing });
  }

  if (input.name && findAgentByNameCI(input.name, id)) {
    return jsonError(409, "name_conflict", `An agent named "${input.name}" already exists.`);
  }

  try {
    const updated = db
      .update(agents)
      .set(input)
      .where(eq(agents.id, id))
      .returning()
      .get();
    return Response.json({ data: updated });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return jsonError(409, "name_conflict", `An agent named "${input.name}" already exists.`);
    }
    throw error;
  }
}

// Elimina un agente. Le conversazioni direct con l'agente vengono eliminate
// (i loro messaggi cascadano via FK); i messaggi di gruppo restano, con
// agentId azzerato dal FK onDelete: set null.
export async function DELETE(_request: Request, { params }: RouteParams) {
  await connection();
  const { id } = await params;

  const existing = db.select().from(agents).where(eq(agents.id, id)).get();
  if (!existing) {
    return jsonError(404, "agent_not_found", `No agent with id "${id}".`);
  }

  db.transaction((tx) => {
    tx.delete(conversations)
      .where(and(eq(conversations.agentId, id), eq(conversations.type, "direct")))
      .run();
    tx.delete(agents).where(eq(agents.id, id)).run();
  });

  return Response.json({ data: existing });
}
