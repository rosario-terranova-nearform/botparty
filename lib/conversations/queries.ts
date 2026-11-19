import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  agents,
  conversations,
  messages,
  type Agent,
  type Conversation,
  type Message,
} from "@/lib/db/schema";
import { getSettings } from "@/lib/settings";

// Il gruppo è unico e non cancellabile: lo si trova o crea lazy al primo
// accesso (il seed lo crea già, ma la API non deve dipendere dall'ordine
// di esecuzione degli script).
export function getOrCreateGroupConversation(): Conversation {
  const existing = db
    .select()
    .from(conversations)
    .where(eq(conversations.type, "group"))
    .get();
  if (existing) return existing;
  return db.insert(conversations).values({ type: "group" }).returning().get();
}

export function findConversation(id: string): Conversation | undefined {
  return db
    .select()
    .from(conversations)
    .where(eq(conversations.id, id))
    .get();
}

// Chat 1:1 con un agente: esiste al più una direct per agente.
export function findDirectConversation(agentId: string): Conversation | undefined {
  return db
    .select()
    .from(conversations)
    .where(
      and(eq(conversations.type, "direct"), eq(conversations.agentId, agentId)),
    )
    .get();
}

export type MessageWithAgent = Message & {
  // Dati dell'agente autore join; null per messaggi utente/system o se
  // l'agente è stato eliminato (FK onDelete: set null).
  agent: Pick<Agent, "id" | "name" | "emoji" | "color"> | null;
};

// Ultimi `limit` messaggi in ordine cronologico. Ordinamento per rowid:
// createdAt ha risoluzione al millisecondo e non distingue raffiche nello
// stesso istante (stesso criterio di loadHistory in run.ts).
export function listMessages(
  conversationId: string,
  limit: number,
): MessageWithAgent[] {
  const rows = db
    .select({
      message: messages,
      agent: {
        id: agents.id,
        name: agents.name,
        emoji: agents.emoji,
        color: agents.color,
      },
    })
    .from(messages)
    .leftJoin(agents, eq(messages.agentId, agents.id))
    .where(eq(messages.conversationId, conversationId))
    .orderBy(sql`${messages}.rowid DESC`)
    .limit(limit)
    .all();
  return rows.reverse().map((row) => ({ ...row.message, agent: row.agent }));
}

export type ConversationSummary = {
  id: string;
  type: Conversation["type"];
  // Solo per le direct: l'agente con cui si chiacchiera.
  agent?: Agent;
  lastMessage?: {
    content: string;
    createdAt: Date;
    // Nome dell'agente per i messaggi agente, handle utente per i messaggi
    // utente, null per i messaggi system.
    authorName: string | null;
  };
};

// Anteprima da sidebar: ultimo messaggio con il nome del suo autore
// (`userName` è l'handle utente corrente, senza "@").
function lastMessageSummary(
  conversationId: string,
  agentsById: Map<string, Agent>,
  userName: string,
): ConversationSummary["lastMessage"] {
  const last = db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(sql`${messages}.rowid DESC`)
    .limit(1)
    .get();
  if (!last) return undefined;
  const authorName =
    last.authorType === "user"
      ? userName
      : last.authorType === "system"
        ? null
        : (last.agentId && agentsById.get(last.agentId)?.name) || null;
  return { content: last.content, createdAt: last.createdAt, authorName };
}

// Lista per la sidebar: gruppo pinnato in testa, poi le direct ordinate per
// attività recente (ultimo messaggio, altrimenti creazione della chat).
export function listConversations(): ConversationSummary[] {
  const group = getOrCreateGroupConversation();
  const allAgents = db.select().from(agents).all();
  const agentsById = new Map(allAgents.map((a) => [a.id, a]));
  // Handle utente letto a ogni chiamata: modifiche da /settings efficaci subito.
  const userName = getSettings().userHandle.replace(/^@+/, "");

  const summaries: ConversationSummary[] = [
    {
      id: group.id,
      type: group.type,
      lastMessage: lastMessageSummary(group.id, agentsById, userName),
    },
  ];

  const directs = db
    .select()
    .from(conversations)
    .where(eq(conversations.type, "direct"))
    .all();

  const directSummaries = directs.map((direct) => {
    const summary: ConversationSummary = {
      id: direct.id,
      type: direct.type,
      agent: direct.agentId ? agentsById.get(direct.agentId) : undefined,
      lastMessage: lastMessageSummary(direct.id, agentsById, userName),
    };
    // Attività recente: ultimo messaggio, altrimenti creazione della chat.
    const activityAt = summary.lastMessage?.createdAt ?? direct.createdAt;
    return { summary, activityAt };
  });

  directSummaries.sort(
    (a, b) => b.activityAt.getTime() - a.activityAt.getTime(),
  );

  return summaries.concat(directSummaries.map(({ summary }) => summary));
}
