"use client";

import { useEffect } from "react";
import useSWR from "swr";
import { apiFetcher } from "@/lib/api-client";
import { useOpenRouterKey } from "@/hooks/use-openrouter-key";

export type KeyStatus = {
  source: "env" | "local" | "none";
};

// Da dove arriva la chiave OpenRouter (env / override locale / nessuna).
// Revalida quando l'override in localStorage cambia, così banner e composer
// si sbloccano appena la chiave viene salvata nelle impostazioni, senza
// reload manuale. `source` è undefined durante il primo caricamento.
export function useKeyStatus() {
  const { key } = useOpenRouterKey();
  const { data, error, isLoading, mutate } = useSWR<KeyStatus>(
    "/api/key-status",
    apiFetcher,
  );

  useEffect(() => {
    void mutate();
  }, [key, mutate]);

  return { source: data?.source, error, isLoading, mutate };
}
