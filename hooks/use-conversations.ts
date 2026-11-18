"use client";

import { useEffect } from "react";
import useSWR from "swr";

// Forma di un elemento di GET /api/conversations così come arriva al client
// (le date viaggiano come stringhe ISO nel JSON).
export type ConversationListItem = {
  id: string;
  type: "group" | "direct";
  agent?: {
    id: string;
    name: string;
    emoji: string;
    color: string;
  };
  lastMessage?: {
    content: string;
    createdAt: string;
    authorName: string | null;
  };
};

async function fetcher(url: string): Promise<ConversationListItem[]> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GET ${url} failed with ${res.status}`);
  const json = (await res.json()) as { data: ConversationListItem[] };
  return json.data;
}

// Lista conversazioni per la sidebar. Quando `activeId` è valorizzato (id
// reale oppure l'alias "group"), il hook si sottoscrive agli eventi SSE di
// quella conversazione e invalida la lista a ogni messaggio persistito, così
// l'anteprima dell'ultimo messaggio resta aggiornata dopo uno scambio.
export function useConversations(activeId?: string) {
  const { data, error, isLoading, mutate } = useSWR<ConversationListItem[]>(
    "/api/conversations",
    fetcher,
  );

  const groupId = data?.find((c) => c.type === "group")?.id;
  const eventsId = activeId === "group" ? groupId : activeId;

  useEffect(() => {
    if (!eventsId) return;
    const source = new EventSource(
      `/api/conversations/${eventsId}/events`,
    );
    source.onmessage = (raw) => {
      try {
        const event = JSON.parse(raw.data as string) as { type?: string };
        // Solo gli eventi che persistono un messaggio cambiano l'anteprima.
        if (event.type === "message" || event.type === "system") {
          void mutate();
        }
      } catch {
        // Frame non JSON: ignorato.
      }
    };
    return () => source.close();
  }, [eventsId, mutate]);

  return { conversations: data, error, isLoading, mutate };
}
