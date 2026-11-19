"use client";

import useSWR from "swr";
import { apiFetcher } from "@/lib/api-client";

// Messaggio così come arriva al client: le date viaggiano come stringhe ISO
// nel JSON. `agent` è il join lato server (nome/emoji/colore); per i
// messaggi appesi in tempo reale via SSE è null e la UI risolve l'autore
// dalla lista agenti (agentsById).
export type ChatMessage = {
  id: string;
  conversationId: string;
  authorType: "user" | "agent" | "system";
  agentId: string | null;
  content: string;
  mentionsUser: boolean;
  createdAt: string;
  agent: {
    id: string;
    name: string;
    emoji: string;
    color: string;
  } | null;
};

export function messagesKey(conversationId: string): string {
  return `/api/conversations/${conversationId}/messages`;
}

// Ultimi messaggi della conversazione in ordine cronologico. Niente
// revalidateOnFocus: i nuovi messaggi arrivano via SSE e a `done` la cache
// viene già rivalidata (vedi use-conversation-events).
export function useMessages(conversationId: string) {
  const { data, error, isLoading, mutate } = useSWR<ChatMessage[]>(
    messagesKey(conversationId),
    apiFetcher,
    { revalidateOnFocus: false },
  );
  return { messages: data, error, isLoading, mutate };
}

// Append con dedupe per id: i messaggi che arrivano via SSE sono già
// persistiti sul server, quindi si aggiungono alla cache senza revalidate.
export function appendMessage(
  list: ChatMessage[] | undefined,
  message: ChatMessage,
): ChatMessage[] | undefined {
  if (!list) return list;
  if (list.some((m) => m.id === message.id)) return list;
  return [...list, message];
}
