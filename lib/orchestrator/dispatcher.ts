import { db } from "@/lib/db";
import { messages } from "@/lib/db/schema";
import type { OrchestratorEvent } from "./events";
import { runOrchestrator } from "./run";

// Single-flight per conversazione + pub/sub degli eventi dell'orchestratore.
//
// Ogni messaggio utente POSTato viene accodato qui: se per quella
// conversazione non c'è un giro in corso parte subito il loop di consumo
// (fire-and-forget, la risposta HTTP non aspetta l'LLM), altrimenti viene
// processato dopo il giro corrente. Gli eventi emessi da runOrchestrator
// vengono ritrasmessi a tutti i subscriber SSE della conversazione.

export type QueuedUserMessage = {
  // Testo del messaggio utente (già persistito dalla route POST messages).
  text: string;
  // Chiave risolta dalla richiesta che ha postato il messaggio.
  apiKey: string;
  askEveryone?: boolean;
};

type Listener = (event: OrchestratorEvent) => void;

type ConversationRuntime = {
  running: boolean;
  queue: QueuedUserMessage[];
  listeners: Set<Listener>;
};

// Singleton su globalThis, stesso motivo del client db: in dev l'hot-reload
// riesegue i moduli e perderebbe code e subscriber.
const globalForOrchestrator = globalThis as unknown as {
  orchestratorRuntimes?: Map<string, ConversationRuntime>;
};

const runtimes = (globalForOrchestrator.orchestratorRuntimes ??= new Map());

function getRuntime(conversationId: string): ConversationRuntime {
  let runtime = runtimes.get(conversationId);
  if (!runtime) {
    runtime = { running: false, queue: [], listeners: new Set() };
    runtimes.set(conversationId, runtime);
  }
  return runtime;
}

// Sottoscrive gli eventi di una conversazione; ritorna l'unsubscribe.
export function subscribeToConversation(
  conversationId: string,
  listener: Listener,
): () => void {
  const runtime = getRuntime(conversationId);
  runtime.listeners.add(listener);
  return () => {
    runtime.listeners.delete(listener);
    // Niente giro in corso e nessuno in ascolto: la entry può sparire.
    if (!runtime.running && runtime.queue.length === 0 && runtime.listeners.size === 0) {
      runtimes.delete(conversationId);
    }
  };
}

function broadcast(conversationId: string, event: OrchestratorEvent): void {
  const runtime = runtimes.get(conversationId);
  if (!runtime) return;
  for (const listener of runtime.listeners) {
    try {
      listener(event);
    } catch {
      // Un subscriber difettoso (es. stream SSE già chiuso) non deve
      // fermare il giro né gli altri subscriber.
    }
  }
}

// Accoda il messaggio utente e avvia il loop se non c'è già (single-flight).
// Non ritorna mai una promise da attendere: il chiamante risponde subito.
export function enqueueUserMessage(
  conversationId: string,
  message: QueuedUserMessage,
): void {
  const runtime = getRuntime(conversationId);
  runtime.queue.push(message);
  if (runtime.running) return;
  runtime.running = true;
  void drain(conversationId, runtime);
}

// Consuma la coda un messaggio alla volta: ogni messaggio utente ha diritto
// al suo giro completo (typing → risposte → done) prima del successivo.
async function drain(
  conversationId: string,
  runtime: ConversationRuntime,
): Promise<void> {
  try {
    while (runtime.queue.length > 0) {
      const next = runtime.queue.shift()!;
      try {
        for await (const event of runOrchestrator({
          conversationId,
          text: next.text,
          apiKey: next.apiKey,
          askEveryone: next.askEveryone,
        })) {
          broadcast(conversationId, event);
        }
      } catch {
        // Errori inattesi (non LLM: quelli hanno già retry + system dentro
        // run(), es. conversazione sparita a metà giro). Il giro si chiude
        // comunque con system + done, così la UI si sblocca, e la coda
        // prosegue col messaggio successivo.
        const message = db
          .insert(messages)
          .values({
            conversationId,
            authorType: "system",
            content: "Qualcosa è andato storto: riprova.",
          })
          .returning()
          .get();
        broadcast(conversationId, { type: "system", conversationId, message });
        broadcast(conversationId, { type: "done", conversationId });
      }
    }
  } finally {
    runtime.running = false;
    if (runtime.queue.length === 0 && runtime.listeners.size === 0) {
      runtimes.delete(conversationId);
    }
  }
}
