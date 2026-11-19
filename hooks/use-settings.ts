"use client";

import useSWR from "swr";
import { apiFetcher } from "@/lib/api-client";

// Mirror di AppSettings/DEFAULT_SETTINGS in lib/settings.ts (modulo
// server-only: legge il DB). Tipo e default sono duplicati apposta per non
// bundle-izzare quel modulo nei chunk client, come già fatto per
// OPENROUTER_KEY_HEADER in lib/api-client.ts. Tenere allineati.
export type TypingSpeed = "realistic" | "instant";

export type AppSettings = {
  userHandle: string;
  maxAgentTurns: number;
  memoryWindow: number;
  typingSpeed: TypingSpeed;
};

export const DEFAULT_SETTINGS: AppSettings = {
  userHandle: "@Tu",
  maxAgentTurns: 5,
  memoryWindow: 50,
  typingSpeed: "realistic",
};

export const settingsKey = "/api/settings";

// Settings app (GET /api/settings). Finché il primo fetch non è tornato
// risponde con i default, così composer e message-list non restano vuoti.
// La chiave SWR è condivisa: una PATCH da /settings seguita da mutate
// aggiorna tutti i consumatori (highlight @handle, autocomplete, ...).
export function useSettings() {
  const { data, error, isLoading, mutate } = useSWR<AppSettings>(
    settingsKey,
    apiFetcher,
  );
  return { settings: data ?? DEFAULT_SETTINGS, error, isLoading, mutate };
}
