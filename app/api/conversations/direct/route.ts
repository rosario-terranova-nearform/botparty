import { eq } from "drizzle-orm";
import { connection } from "next/server";
import { jsonError, zodErrorMessage } from "@/lib/api";
import { findDirectConversation } from "@/lib/conversations/queries";
import { db } from "@/lib/db";
import { agents, conversations } from "@/lib/db/schema";
import { directConversationCreateSchema } from "@/lib/validation";

// Get-or-create della chat 1:1 con un agente (dalla rubrica). Esiste al più
// una direct per agente: se c'è già, risponde con il suo id.
export async function POST(request: Request) {
  await connection();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "validation_error", "Invalid JSON body.");
  }

  const parsed = directConversationCreateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, "validation_error", zodErrorMessage(parsed.error));
  }

  const { agentId } = parsed.data;

  const agent = db.select().from(agents).where(eq(agents.id, agentId)).get();
  if (!agent) {
    return jsonError(404, "agent_not_found", `No agent with id "${agentId}".`);
  }

  const existing = findDirectConversation(agentId);
  if (existing) {
    return Response.json({ data: { id: existing.id } });
  }

  const created = db
    .insert(conversations)
    .values({ type: "direct", agentId })
    .returning()
    .get();
  return Response.json({ data: { id: created.id } }, { status: 201 });
}
