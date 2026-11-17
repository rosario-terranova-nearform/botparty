import { connection } from "next/server";
import { listConversations } from "@/lib/conversations/queries";

// Lista per la sidebar: gruppo pinnato in testa, poi le direct ordinate per
// attività recente, ognuna con l'anteprima dell'ultimo messaggio.
// Il gruppo viene trovato o creato lazy al primo accesso.
export async function GET() {
  await connection();
  return Response.json({ data: listConversations() });
}
