import { streamText } from "ai";

export { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";

// Auto-router del free tier: sceglie un modello free disponibile, robusto se
// un modello specifico sparisce dal tier.
export const DEFAULT_MODEL = "openrouter/free";

export type StreamAgentReplyOptions = {
  apiKey: string;
  model?: string;
  system: string;
  // Trascrizione della conversazione ("Nome: testo", ultimi N messaggi).
  transcript: string;
  // Default 0.9: personalità vivaci.
  temperature?: number;
};

export function streamAgentReply({
  apiKey,
  model = DEFAULT_MODEL,
  system,
  transcript,
  temperature = 0.9,
}: StreamAgentReplyOptions) {
  const openrouter = createOpenRouter({ apiKey });
  return streamText({
    model: openrouter.chat(model),
    system,
    messages: [{ role: "user", content: transcript }],
    temperature,
    // Il default dell'AI SDK è console.error dell'errore, che include
    // requestBodyValues e altri dettagli della chiamata: troppo rischioso
    // con una chiave in gioco. Gli errori arrivano comunque allo chiamante
    // via stream (l'orchestratore fa retry + messaggio system).
    onError: () => {},
  });
}
