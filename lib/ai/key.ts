// Risoluzione della chiave OpenRouter.
// Priorità 1: header `x-openrouter-key` (override salvato dall'utente in
// localStorage e inviato dal client). Priorità 2: OPENROUTER_API_KEY da
// .env.local. La chiave non finisce mai nei log, nelle risposte API, né in
// variabili NEXT_PUBLIC_*.

export const OPENROUTER_KEY_HEADER = "x-openrouter-key";

export type ApiKeySource = "local" | "env" | "none";

function headerKey(request: Request): string | null {
  return request.headers.get(OPENROUTER_KEY_HEADER)?.trim() || null;
}

function envKey(): string | null {
  return process.env.OPENROUTER_API_KEY?.trim() || null;
}

export function resolveApiKey(request: Request): string | null {
  return headerKey(request) ?? envKey();
}

export function resolveApiKeySource(request: Request): ApiKeySource {
  if (headerKey(request)) return "local";
  if (envKey()) return "env";
  return "none";
}
