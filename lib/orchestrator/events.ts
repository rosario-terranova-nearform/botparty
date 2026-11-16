import type { Message } from "@/lib/db/schema";

// Eventi emessi dall'orchestratore durante un giro. Condivisi con la route
// SSE (task 06) e con la UI (task 08): non cambiare le shape alla leggera.

export type TypingEvent = {
  type: "typing";
  conversationId: string;
  agentId: string;
};

// Delta di streaming: la bolla dell'agente si riempie live in UI.
export type ChunkEvent = {
  type: "chunk";
  conversationId: string;
  agentId: string;
  delta: string;
};

// Risposta di un agente, già persistita su DB.
export type MessageEvent = {
  type: "message";
  conversationId: string;
  message: Message;
};

// Messaggio di sistema (es. agente che non risponde dopo il retry), già
// persistito su DB con authorType "system".
export type SystemEvent = {
  type: "system";
  conversationId: string;
  message: Message;
};

// Fine del giro: sempre emesso, anche in caso di silenzio (coda vuota).
export type DoneEvent = {
  type: "done";
  conversationId: string;
};

export type OrchestratorEvent =
  | TypingEvent
  | ChunkEvent
  | MessageEvent
  | SystemEvent
  | DoneEvent;
