import { count, eq } from "drizzle-orm";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ChatHeader } from "@/components/chat-header";
import {
  findConversation,
  getOrCreateGroupConversation,
} from "@/lib/conversations/queries";
import { db } from "@/lib/db";
import { agents } from "@/lib/db/schema";

// Pagina conversazione (gruppo o direct). L'alias "group" risolve la stanza
// di gruppo, creata lazy se assente. Il corpo (messaggi, streaming, composer)
// arriva con il task 08: qui c'è il guscio con header ed empty state.
//
// I dati arrivano da SQLite per-request: opt-out dalla validazione
// instant-navigation di Cache Components per questo segmento (come in root).
export const instant = false;

export default async function ChatConversationPage({
  params,
}: PageProps<"/chat/[id]">) {
  await connection();
  const { id } = await params;
  const t = await getTranslations();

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
        <div className="flex flex-1 items-center justify-center p-8">
          <p className="text-sm text-muted-foreground">
            {t("chat.emptyDirect", { name: agent.name })}
          </p>
        </div>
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
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-sm text-muted-foreground">{t("chat.emptyGroup")}</p>
      </div>
    </>
  );
}
