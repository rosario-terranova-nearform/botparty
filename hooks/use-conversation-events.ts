"use client";

import { useEffect, useState } from "react";
import { useSWRConfig } from "swr";
import { appendMessage, messagesKey, type ChatMessage } from "@/hooks/use-messages";

// Eventi SSE dell'orchestratore (mirror di lib/orchestrator/events.ts; il
// campo `message` viaggia serializzato in JSON, con createdAt ISO).
type TypingEvent = {
  type: "typing";
  conversationId: string;
  agentId: string;
};

type ChunkEvent = {
  type: "chunk";
  conversationId: string;
  agentId: string;
  delta: string;
};

type MessageEvent = {
  type: "message";
  conversationId: string;
  message: ChatMessage;
};

type SystemEvent = {
  type: "system";
  conversationId: string;
  message: ChatMessage;
};

type DoneEvent = {
  type: "done";
  conversationId: string;
};

type ConversationEvent =
  | TypingEvent
  | ChunkEvent
  | MessageEvent
  | SystemEvent
  | DoneEvent;

export type StreamingState = {
  agentId: string;
  text: string;
} | null;

// Stato live: chi sta scrivendo e il testo parziale dello streaming. Al
// massimo un agente alla volta (l'orchestratore è sequenziale).
export type ConversationLiveState = {
  typingAgentId: string | null;
  streaming: StreamingState;
};

const INITIAL_RETRY_DELAY_MS = 1000;
const MAX_RETRY_DELAY_MS = 15_000;

// Apre lo stream SSE della conversazione e tiene allineati cache SWR e
// stato live: message/system vengono appesi alla cache messaggi (già
// persistiti, niente revalidate), a `done` si revalidano messaggi e lista
// conversazioni (anteprima sidebar). Riconnessione manuale con backoff
// esponenziale (1s, 2s, 4s... max 15s), reset a ogni evento ricevuto.
// Con la pagina nascosta lo stream viene chiuso (visibilitychange): al
// ritorno in primo piano ci si riconnette subito (backoff azzerato) e si
// risincronizzano i messaggi, che potrebbero essere arrivati nel frattempo.
export function useConversationEvents(
  conversationId: string,
): ConversationLiveState {
  const { mutate } = useSWRConfig();
  const [typingAgentId, setTypingAgentId] = useState<string | null>(null);
  const [streaming, setStreaming] = useState<StreamingState>(null);

  useEffect(() => {
    let source: EventSource | null = null;
    let stopped = false;
    let attempt = 0;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;

    const resetLive = () => {
      setTypingAgentId(null);
      setStreaming(null);
    };

    const appendToCache = (message: ChatMessage) => {
      void mutate(
        messagesKey(conversationId),
        (current: ChatMessage[] | undefined) => appendMessage(current, message),
        { revalidate: false },
      );
    };

    const handle = (event: ConversationEvent) => {
      switch (event.type) {
        case "typing":
          // Un nuovo turno inizia: lo streaming del turno precedente è già
          // stato chiuso dal suo `message`, qui si mostra solo l'indicatore.
          setStreaming(null);
          setTypingAgentId(event.agentId);
          break;
        case "chunk":
          // Al primo chunk l'indicatore cede il posto alla bolla live.
          setTypingAgentId(null);
          setStreaming((prev) =>
            prev && prev.agentId === event.agentId
              ? { agentId: event.agentId, text: prev.text + event.delta }
              : { agentId: event.agentId, text: event.delta },
          );
          break;
        case "message":
          resetLive();
          appendToCache(event.message);
          break;
        case "system":
          // Es. agente che non risponde dopo il retry: il suo typing va
          // pulito, il giro prosegue col prossimo `typing` se c'è.
          resetLive();
          appendToCache(event.message);
          break;
        case "done":
          resetLive();
          void mutate(messagesKey(conversationId));
          void mutate("/api/conversations");
          break;
      }
    };

    const connect = () => {
      if (stopped) return;
      source = new EventSource(`/api/conversations/${conversationId}/events`);
      source.onopen = () => {
        attempt = 0;
      };
      source.onmessage = (raw) => {
        attempt = 0;
        try {
          handle(JSON.parse(raw.data as string) as ConversationEvent);
        } catch {
          // Frame non JSON: ignorato (i keep-alive sono commenti SSE e non
          // arrivano a onmessage).
        }
      };
      source.onerror = () => {
        source?.close();
        source = null;
        if (stopped) return;
        // Connessione persa: lo stato live potrebbe essere stantio.
        resetLive();
        // Pagina nascosta: niente riconnessione, ci pensa handleVisibility
        // al ritorno in primo piano.
        if (document.visibilityState === "hidden") return;
        const delay = Math.min(
          INITIAL_RETRY_DELAY_MS * 2 ** attempt,
          MAX_RETRY_DELAY_MS,
        );
        attempt += 1;
        reconnectTimer = setTimeout(connect, delay);
      };
    };

    const disconnect = () => {
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = undefined;
      }
      source?.close();
      source = null;
    };

    // Pagina nascosta → chiudi lo stream (niente traffico in background).
    // Pagina di nuovo visibile → riconnetti subito azzerando il backoff e
    // rivalida i messaggi: eventi arrivati nel frattempo sono andati persi.
    const handleVisibility = () => {
      if (stopped) return;
      if (document.visibilityState === "hidden") {
        resetLive();
        disconnect();
        return;
      }
      attempt = 0;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = undefined;
      }
      if (!source) connect();
      void mutate(messagesKey(conversationId));
      void mutate("/api/conversations");
    };

    connect();
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", handleVisibility);
      disconnect();
    };
  }, [conversationId, mutate]);

  return { typingAgentId, streaming };
}
