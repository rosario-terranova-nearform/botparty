import { eq } from "drizzle-orm";
import { connection } from "next/server";
import { jsonError } from "@/lib/api";
import { findConversation } from "@/lib/conversations/queries";
import { db } from "@/lib/db";
import { messages } from "@/lib/db/schema";

type RouteParams = { params: Promise<{ id: string }> };

// Svuota la storia della conversazione. Vale anche per il gruppo (che non
// può essere eliminato, solo ripulito).
export async function POST(_request: Request, { params }: RouteParams) {
  await connection();
  const { id } = await params;

  if (!findConversation(id)) {
    return jsonError(404, "conversation_not_found", `No conversation with id "${id}".`);
  }

  const result = db.delete(messages).where(eq(messages.conversationId, id)).run();
  return Response.json({ data: { deleted: result.changes } });
}
