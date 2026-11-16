import type { Agent } from "@/lib/db/schema";

export type MentionMatch = {
  // Nome canonico com'è scritto nella lista passata in input.
  name: string;
  // Posizione della "@" nel testo.
  index: number;
};

// Caratteri "di parola": lettere, numeri, underscore (unicode-aware).
const WORD_CHAR = /[\p{L}\p{N}_]/u;

function isBoundaryBefore(text: string, index: number): boolean {
  if (index === 0) return true;
  return !WORD_CHAR.test(text[index - 1]);
}

function isBoundaryAfter(text: string, index: number): boolean {
  if (index >= text.length) return true;
  return !WORD_CHAR.test(text[index]);
}

// Trova le occorrenze di "@nome" nel testo, case-insensitive. Supporta nomi
// con spazi; a parità di "@" vince il nome più lungo (match greedy). La "@"
// deve essere a inizio stringa o preceduta da un non-carattere di parola
// (evita falsi positivi tipo email), e il nome deve chiudere su un confine
// di parola ("@Vipera!" ok, "@Viperax" no).
export function findMentions(text: string, names: string[]): MentionMatch[] {
  const candidates = [...new Set(names)]
    .filter((name) => name.length > 0)
    .sort((a, b) => b.length - a.length);
  const lowered = text.toLowerCase();
  const matches: MentionMatch[] = [];
  let i = 0;
  while (i < text.length) {
    const at = text.indexOf("@", i);
    if (at === -1) break;
    i = at + 1;
    if (!isBoundaryBefore(text, at)) continue;
    const rest = lowered.slice(at + 1);
    for (const name of candidates) {
      const loweredName = name.toLowerCase();
      if (
        rest.startsWith(loweredName) &&
        isBoundaryAfter(text, at + 1 + loweredName.length)
      ) {
        matches.push({ name, index: at });
        i = at + 1 + loweredName.length;
        break;
      }
    }
  }
  return matches;
}

// Agenti taggati nel testo, in ordine di apparizione, senza duplicati.
export function findMentionedAgents(text: string, agents: Agent[]): Agent[] {
  const byLowerName = new Map(agents.map((a) => [a.name.toLowerCase(), a]));
  const result: Agent[] = [];
  const seen = new Set<string>();
  for (const match of findMentions(text, agents.map((a) => a.name))) {
    const key = match.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const agent = byLowerName.get(key);
    if (agent) result.push(agent);
  }
  return result;
}

// True se il testo tagga l'handle utente (es. "@Tu"). L'handle può essere
// passato con o senza la "@" iniziale.
export function mentionsUser(text: string, userHandle: string): boolean {
  const handle = userHandle.replace(/^@+/, "").trim();
  if (!handle) return false;
  return findMentions(text, [handle]).length > 0;
}

// Il nome compare nel testo anche senza "@" (es. "come dice Vipera..."),
// con confini di parola, case-insensitive. Usato per il boost "risposta
// diretta" in decide.ts.
export function isNamedInText(text: string, name: string): boolean {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`, "iu").test(text);
}
