// Impostazioni globali dell'app.
//
// Le costanti esportate (MAX_AGENT_TURNS, MEMORY_WINDOW, USER_HANDLE, ...)
// restano i DEFAULT concordati e sono usate come fallback quando la tabella
// `settings` non ha override. I valori effettivi si leggono con
// `getSettings()`, che fonde i default con le righe della tabella.
//
// Scelta tecnica: getter SINCRONO senza cache. better-sqlite3 è sincrono e
// la lettura di 4 righe è trascurabile, quindi ogni giro dell'orchestratore
// rilegge i valori correnti: le modifiche da /settings sono efficaci subito,
// senza restart e senza invalidazione da gestire.
//
// Modulo SERVER-ONLY (importa il db): i componenti client non devono
// importarlo; la UI legge le impostazioni via GET /api/settings e l'hook
// hooks/use-settings.ts (che duplica tipo e default, tenere allineati).
import { db } from "@/lib/db";
import { settings as settingsTable } from "@/lib/db/schema";

// Max turni agente-agente per messaggio utente (hard cap sui loop di tag).
export const MAX_AGENT_TURNS = 5;

// Finestra di memoria: ultimi N messaggi passati come contesto al modello.
export const MEMORY_WINDOW = 50;

// Handle dell'utente umano nella trascrizione e per il flag mentionsUser.
export const USER_HANDLE = "@Tu";

// Delay random prima di ogni turno (simula "sta scrivendo..."). Con
// typingSpeed "instant" il delay è saltato del tutto.
export const TURN_DELAY_MIN_MS = 500;
export const TURN_DELAY_MAX_MS = 2000;

// Backoff prima del retry dopo un errore LLM.
export const RETRY_BACKOFF_MS = 3000;

// Probabilità di continuare un loop agente-agente: si moltiplica per questo
// fattore a ogni salto di profondità (depth 1 → 0.7, depth 2 → 0.49, ...).
export const LOOP_PROBABILITY_DECAY = 0.7;

// Chiavi persistite nella tabella settings.
export const SETTINGS_KEYS = [
  "userHandle",
  "maxAgentTurns",
  "memoryWindow",
  "typingSpeed",
] as const;

export type TypingSpeed = "realistic" | "instant";

export type AppSettings = {
  userHandle: string;
  maxAgentTurns: number;
  memoryWindow: number;
  typingSpeed: TypingSpeed;
};

export const DEFAULT_SETTINGS: AppSettings = {
  userHandle: USER_HANDLE,
  maxAgentTurns: MAX_AGENT_TURNS,
  memoryWindow: MEMORY_WINDOW,
  typingSpeed: "realistic",
};

// Stessi range della validazione API (settingsUpdateSchema in
// lib/validation.ts): servono da rete di sicurezza se la tabella contiene
// valori scritti a mano.
const RANGES: Record<"maxAgentTurns" | "memoryWindow", { min: number; max: number }> = {
  maxAgentTurns: { min: 0, max: 20 },
  memoryWindow: { min: 10, max: 200 },
};

function parseBoundedInt(
  raw: string | undefined,
  key: keyof typeof RANGES,
): number | undefined {
  if (raw === undefined) return undefined;
  const value = Number(raw);
  const { min, max } = RANGES[key];
  if (!Number.isInteger(value) || value < min || value > max) return undefined;
  return value;
}

// Settings effettive: default + override dalla tabella. Chiavi assenti o
// invalide ricadono sul default corrispondente.
export function getSettings(): AppSettings {
  const rows = db.select().from(settingsTable).all();
  const map = new Map(rows.map((row) => [row.key, row.value]));

  const userHandle = map.get("userHandle")?.trim();
  return {
    userHandle: userHandle || DEFAULT_SETTINGS.userHandle,
    maxAgentTurns:
      parseBoundedInt(map.get("maxAgentTurns"), "maxAgentTurns") ??
      DEFAULT_SETTINGS.maxAgentTurns,
    memoryWindow:
      parseBoundedInt(map.get("memoryWindow"), "memoryWindow") ??
      DEFAULT_SETTINGS.memoryWindow,
    typingSpeed:
      map.get("typingSpeed") === "instant" ? "instant" : "realistic",
  };
}

// Upsert delle chiavi presenti in `patch` (undefined = non toccare) e
// ritorno delle settings risultanti.
export function updateSettings(patch: Partial<AppSettings>): AppSettings {
  const entries = Object.entries(patch).filter(
    (entry): entry is [string, string | number] => entry[1] !== undefined,
  );
  if (entries.length > 0) {
    db.transaction((tx) => {
      for (const [key, value] of entries) {
        const serialized = String(value);
        tx.insert(settingsTable)
          .values({ key, value: serialized })
          .onConflictDoUpdate({
            target: settingsTable.key,
            set: { value: serialized },
          })
          .run();
      }
    });
  }
  return getSettings();
}
