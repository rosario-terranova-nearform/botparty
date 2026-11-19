// Utility lato client per parlare con le API di botparty.
//
// La chiave OpenRouter in override vive in localStorage (mai in
// NEXT_PUBLIC_*, mai persistita sul server) e viene attaccata qui a ogni
// fetch verso /api/* come header `x-openrouter-key`, così SWR fetcher e
// mutazioni la mandano tutte senza ripetere la logica.

// Mirror di OPENROUTER_KEY_HEADER in lib/ai/key.ts (modulo usato dal
// server): la stringa è duplicata apposta per non bundle-izzare quel modulo
// nei chunk client. Tenere allineate.
export const OPENROUTER_KEY_HEADER = "x-openrouter-key";

export const OPENROUTER_KEY_STORAGE_KEY = "botparty:openrouter-key";

// Evento window emesso quando la chiave cambia in QUESTA tab (l'evento
// "storage" nativo scatta solo nelle altre tab).
export const OPENROUTER_KEY_CHANGED_EVENT = "botparty:openrouter-key-changed";

export function getStoredOpenRouterKey(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(OPENROUTER_KEY_STORAGE_KEY);
  } catch {
    // localStorage non disponibile (es. navigazione privata restrittiva).
    return null;
  }
}

export function setStoredOpenRouterKey(key: string | null): void {
  if (typeof window === "undefined") return;
  const trimmed = key?.trim() ?? "";
  try {
    if (trimmed) {
      window.localStorage.setItem(OPENROUTER_KEY_STORAGE_KEY, trimmed);
    } else {
      window.localStorage.removeItem(OPENROUTER_KEY_STORAGE_KEY);
    }
  } catch {
    // Come sopra: se non si può persistere, gli hook tengono comunque
    // l'ultimo valore notificato per questa sessione di pagina.
  }
  window.dispatchEvent(new Event(OPENROUTER_KEY_CHANGED_EVENT));
}

// fetch con l'header della chiave attaccato (se presente).
export async function apiFetch(
  input: string,
  init?: RequestInit,
): Promise<Response> {
  const headers = new Headers(init?.headers);
  const key = getStoredOpenRouterKey();
  if (key) headers.set(OPENROUTER_KEY_HEADER, key);
  return fetch(input, { ...init, headers });
}

// Errore di una chiamata API: conserva status HTTP e codice errore del
// server (shape { error: { code, message } }).
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// Fetcher SWR condiviso: srotola { data } e lancia ApiError con l'eventuale
// { error } restituito dal server.
export async function apiFetcher<T>(url: string): Promise<T> {
  const res = await apiFetch(url);
  const json = (await res.json().catch(() => null)) as {
    data?: T;
    error?: { code?: string; message?: string };
  } | null;
  if (!res.ok) {
    throw new ApiError(
      res.status,
      json?.error?.code ?? "request_failed",
      json?.error?.message ?? `${url} failed with ${res.status}`,
    );
  }
  return json?.data as T;
}
