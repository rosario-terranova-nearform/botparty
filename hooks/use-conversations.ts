"use client";

import { useEffect } from "react";
import useSWR from "swr";
import { apiFetcher } from "@/lib/api-client";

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

// Lista conversazioni per la sidebar. Quando `activeId` è valorizzato (id
// reale oppure l'alias "group"), il hook si sottoscrive agli eventi SSE di
// quella conversazione e invalida la lista a ogni messaggio persistito, così
// l'anteprima dell'ultimo messaggio resta aggiornata dopo uno scambio.
// Niente revalidateOnFocus: gli aggiornamenti arrivano via SSE; con la
// pagina nascosta lo stream viene chiuso e al ritorno la lista si rivalida.
export function useConversations(activeId?: string) {
  const { data, error, isLoading, mutate } = useSWR<ConversationListItem[]>(
    "/api/conversations",
    apiFetcher,
    { revalidateOnFocus: false },
  );

  const groupId = data?.find((c) => c.type === "group")?.id;
  const eventsId = activeId === "group" ? groupId : activeId;

  useEffect(() => {
    if (!eventsId) return;
    let source: EventSource | null = null;

    const connect = () => {
      source = new EventSource(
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
    };

    const disconnect = () => {
      source?.close();
      source = null;
    };

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        disconnect();
        return;
      }
      // Di nuovo visibile: riconnetti e rivalida (eventi persi nel frattempo).
      if (!source) connect();
      void mutate();
    };

    connect();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      disconnect();
    };
  }, [eventsId, mutate]);

  return { conversations: data, error, isLoading, mutate };
}
