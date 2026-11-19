"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  OPENROUTER_KEY_CHANGED_EVENT,
  OPENROUTER_KEY_STORAGE_KEY,
  getStoredOpenRouterKey,
  setStoredOpenRouterKey,
} from "@/lib/api-client";

// Notifica i cambi di chiave: evento custom per questa tab, "storage" per
// le modifiche fatte in altre tab.
function subscribe(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === OPENROUTER_KEY_STORAGE_KEY) {
      onChange();
    }
  };
  window.addEventListener(OPENROUTER_KEY_CHANGED_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(OPENROUTER_KEY_CHANGED_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

// Override della chiave OpenRouter salvato in localStorage. `key` è null se
// non c'è override (vale la chiave da .env.local); `setKey(null)` rimuove
// l'override. Reattivo: i componenti si aggiornano appena la chiave cambia.
export function useOpenRouterKey() {
  const key = useSyncExternalStore(subscribe, getStoredOpenRouterKey, () => null);
  const setKey = useCallback(
    (value: string | null) => setStoredOpenRouterKey(value),
    [],
  );
  return { key, setKey } as const;
}
