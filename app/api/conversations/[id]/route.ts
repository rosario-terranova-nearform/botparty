import { eq } from "drizzle-orm";
import { connection } from "next/server";
import { jsonError } from "@/lib/api";
import { findConversation } from "@/lib/conversations/queries";
import { db } from "@/lib/db";
import { conversations } from "@/lib/db/schema";

type RouteParams = { params: Promise<{ id: string }> };

// Elimina una chat direct (i messaggi cascadano via FK). Il gruppo è unico
// e non cancellabile: 403.
export async function DELETE(_request: Request, { params }: RouteParams) {
  await connection();
  const { id } = await params;

  const existing = findConversation(id);
  if (!existing) {
    return jsonError(404, "conversation_not_found", `No conversation with id "${id}".`);
  }
  if (existing.type === "group") {
    return jsonError(403, "group_not_deletable", "The group conversation cannot be deleted.");
  }

  db.delete(conversations).where(eq(conversations.id, id)).run();
  return Response.json({ data: existing });
}
