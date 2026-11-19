import { count, eq } from "drizzle-orm";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ChatConversation } from "@/components/chat-conversation";
import { ChatHeader } from "@/components/chat-header";
import {
  findConversation,
  getOrCreateGroupConversation,
} from "@/lib/conversations/queries";
import { db } from "@/lib/db";
import { agents } from "@/lib/db/schema";

// Pagina conversazione (gruppo o direct). L'alias "group" risolve la stanza
// di gruppo, creata lazy se assente. Header lato server; lista messaggi,
// streaming e composer sono client (ChatConversation) e ricevono l'id reale
// della conversazione (le API non conoscono l'alias "group").
//
// I dati arrivano da SQLite per-request: opt-out dalla validazione
// instant-navigation di Cache Components per questo segmento (come in root).
export const instant = false;

export default async function ChatConversationPage({
  params,
}: PageProps<"/chat/[id]">) {
  await connection();
  const { id } = await params;

  const conversation =
    id === "group" ? getOrCreateGroupConversation() : findConversation(id);
  if (!conversation) notFound();

  if (conversation.type === "direct") {
    const agent = conversation.agentId
      ? db.select().from(agents).where(eq(agents.id, conversation.agentId)).get()
      : undefined;
    if (!agent) notFound();

    return (
      <>
        <ChatHeader type="direct" agentName={agent.name} agentEmoji={agent.emoji} />
        <ChatConversation
          conversationId={conversation.id}
          conversationType="direct"
          agentName={agent.name}
        />
      </>
    );
  }

  const [{ value: agentCount }] = db
    .select({ value: count() })
    .from(agents)
    .all();

  return (
    <>
      <ChatHeader type="group" agentCount={agentCount} />
      <ChatConversation
        conversationId={conversation.id}
        conversationType="group"
      />
    </>
  );
}
