"use client";

import useSWR from "swr";
import { apiFetcher } from "@/lib/api-client";

// Dati agente usati dalla UI. I primi 4 campi bastano alla chat (header
// bolle, autocomplete menzioni, risoluzione dell'autore via SSE); la pagina
// /settings usa anche loquacity/model/systemPrompt per la rubrica. Shape
// completo di GET /api/agents, date a parte (non servono alla UI).
export type AgentInfo = {
  id: string;
  name: string;
  emoji: string;
  color: string;
  loquacity: number;
  model: string;
  systemPrompt: string;
  isDefault: boolean;
};

// Lista degli agenti (GET /api/agents), ordinata per nome lato server.
export function useAgents() {
  const { data, error, isLoading, mutate } = useSWR<AgentInfo[]>(
    "/api/agents",
    apiFetcher,
  );
  return { agents: data, error, isLoading, mutate };
}
