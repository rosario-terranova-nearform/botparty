import type { Agent } from "@/lib/db/schema";
import { findMentionedAgents, isNamedInText } from "./mentions";

export type DecideInput = {
  // Testo del messaggio utente appena postato nella stanza di gruppo.
  text: string;
  // Agenti attivi.
  agents: Agent[];
  // AgentId degli ultimi speaker agente, dal più recente, deduplicati.
  recentAgentSpeakerIds: string[];
  // Dal composer: tutti gli agenti rispondono, in ordine casuale.
  askEveryone?: boolean;
  // Iniettabile per i test.
  random?: () => number;
};

const QUESTION_BOOST = 0.25;
const REPLY_BOOST = 0.2;
const PROBABILITY_CAP = 0.95;
const COOLDOWN_SPEAKERS = 2;

// Seleziona chi risponde a un messaggio nella stanza di gruppo.
// - Taggati con @Nome: sempre in coda, in ordine di apparizione nel testo.
// - Non taggati: tiro random() < loquacity/100 con boost e cooldown.
// - Nessun superstite e nessun tag: coda vuota (il silenzio è una feature).
export function decideResponders({
  text,
  agents,
  recentAgentSpeakerIds,
  askEveryone = false,
  random = Math.random,
}: DecideInput): Agent[] {
  if (askEveryone) {
    return shuffle([...agents], random);
  }

  const mentioned = findMentionedAgents(text, agents);
  const mentionedIds = new Set(mentioned.map((a) => a.id));

  const hasQuestion = text.includes("?");
  const lastSpeakerId = recentAgentSpeakerIds[0];
  const cooldownIds = new Set(recentAgentSpeakerIds.slice(0, COOLDOWN_SPEAKERS));

  const volunteers: Agent[] = [];
  for (const agent of agents) {
    if (mentionedIds.has(agent.id)) continue;

    let probability = agent.loquacity / 100;
    // Boost: il messaggio è una domanda.
    if (hasQuestion) probability += QUESTION_BOOST;
    // Boost: il messaggio risponde a una sua battuta recente (era l'ultimo
    // agente a parlare, oppure viene citato per nome anche senza "@").
    if (agent.id === lastSpeakerId || isNamedInText(text, agent.name)) {
      probability += REPLY_BOOST;
    }
    probability = Math.min(probability, PROBABILITY_CAP);
    // Cooldown: ha parlato da poco, probabilità dimezzata.
    if (cooldownIds.has(agent.id)) probability /= 2;

    if (random() < probability) volunteers.push(agent);
  }

  // Prima i taggati (ordine di apparizione), poi i volontari in ordine
  // casuale, così le risposte non seguono sempre lo stesso ordine di rubrica.
  return [...mentioned, ...shuffle(volunteers, random)];
}

function shuffle<T>(items: T[], random: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
