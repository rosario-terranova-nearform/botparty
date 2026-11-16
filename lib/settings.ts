// Impostazioni globali dell'orchestratore. Il task 09 le sposterà nella
// tabella settings rendendole editabili da UI; finché quel task non è
// pronto, qui vivono come costanti con i default concordati.

// Max turni agente-agente per messaggio utente (hard cap sui loop di tag).
export const MAX_AGENT_TURNS = 5;

// Finestra di memoria: ultimi N messaggi passati come contesto al modello.
export const MEMORY_WINDOW = 50;

// Handle dell'utente umano nella trascrizione e per il flag mentionsUser.
export const USER_HANDLE = "@Tu";

// Delay random prima di ogni turno (simula "sta scrivendo...").
export const TURN_DELAY_MIN_MS = 500;
export const TURN_DELAY_MAX_MS = 2000;

// Backoff prima del retry dopo un errore LLM.
export const RETRY_BACKOFF_MS = 3000;

// Probabilità di continuare un loop agente-agente: si moltiplica per questo
// fattore a ogni salto di profondità (depth 1 → 0.7, depth 2 → 0.49, ...).
export const LOOP_PROBABILITY_DECAY = 0.7;
