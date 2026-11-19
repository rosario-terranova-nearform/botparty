import { eq, sql } from "drizzle-orm";
import { streamAgentReply } from "@/lib/ai/openrouter";
import { db } from "@/lib/db";
import {
  agents,
  conversations,
  messages,
  type Agent,
  type Message,
} from "@/lib/db/schema";
import {
  getSettings,
  LOOP_PROBABILITY_DECAY,
  RETRY_BACKOFF_MS,
  TURN_DELAY_MAX_MS,
  TURN_DELAY_MIN_MS,
} from "@/lib/settings";
import { decideResponders } from "./decide";
import type { OrchestratorEvent } from "./events";
import { findMentionedAgents, mentionsUser } from "./mentions";

// Shape minima del risultato di streamText usata qui. Tiparla così permette
// di iniettare uno stub nei test (niente rete, comportamento deterministico).
export type ReplyStream = { textStream: AsyncIterable<string> };

export type ReplyStreamer = (options: {
  apiKey: string;
  model?: string;
  system: string;
  transcript: string;
  temperature?: number;
}) => ReplyStream;

export type RunOptions = {
  conversationId: string;
  // Contenuto del messaggio utente appena persistito (run() non lo salva:
  // lo usa solo per decidere chi risponde nel gruppo).
  text: string;
  apiKey: string;
  askEveryone?: boolean;
  // Dipendenze iniettabili per i test.
  random?: () => number;
  sleep?: (ms: number) => Promise<void>;
  streamReply?: ReplyStreamer;
};

type QueueItem = {
  agent: Agent;
  // 0 = turno innescato dal messaggio utente; ≥1 = turno agente-agente.
  depth: number;
};

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Motore dei turni: async generator che emette eventi
 * typing/chunk/message/system/done. Pura logica server, niente HTTP: il
 * chiamante (API, task 06) persiste il messaggio utente e poi consuma il
 * generator. Risposte sempre in sequenza, mai in parallelo.
 */
export async function* runOrchestrator(
  options: RunOptions,
): AsyncGenerator<OrchestratorEvent> {
  const random = options.random ?? Math.random;
  const sleep = options.sleep ?? defaultSleep;
  const streamReply: ReplyStreamer = options.streamReply ?? streamAgentReply;
  const { conversationId } = options;

  // Settings rilette a ogni giro (getSettings è una lettura SQLite sincrona,
  // trascurabile): le modifiche da /settings sono efficaci subito.
  const settings = getSettings();
  const userName = settings.userHandle.replace(/^@+/, "");

  const conversation = db
    .select()
    .from(conversations)
    .where(eq(conversations.id, conversationId))
    .get();
  if (!conversation) {
    throw new Error(`Conversation not found: ${conversationId}`);
  }

  const allAgents = db.select().from(agents).all();
  const agentsById = new Map(allAgents.map((a) => [a.id, a]));
  const isDirect = conversation.type === "direct";

  let queue: QueueItem[];
  if (isDirect) {
    // Chat 1:1: l'agente risponde sempre, niente loquacità, niente tag in
    // uscita processati, nessun altro agente coinvolto.
    const agent = conversation.agentId
      ? agentsById.get(conversation.agentId)
      : undefined;
    if (!agent) {
      const message = insertSystemMessage(
        conversationId,
        "Questo agente non esiste più.",
      );
      yield { type: "system", conversationId, message };
      yield { type: "done", conversationId };
      return;
    }
    queue = [{ agent, depth: 0 }];
  } else {
    const responders = decideResponders({
      text: options.text,
      agents: allAgents,
      recentAgentSpeakerIds: recentAgentSpeakers(
        loadHistory(conversationId, settings.memoryWindow),
      ),
      askEveryone: options.askEveryone,
      random,
    });
    // Coda vuota = silenzio: nessun errore, si emette solo done a fine giro.
    queue = responders.map((agent) => ({ agent, depth: 0 }));
  }

  // Il cap maxAgentTurns vale solo per i turni agente-agente (depth ≥ 1):
  // la coda iniziale (taggati dall'utente / askEveryone) si esaurisce sempre.
  let spawnedTurns = 0;

  while (queue.length > 0) {
    const item = queue.shift()!;
    if (item.depth > 0 && spawnedTurns >= settings.maxAgentTurns) continue;

    // typingSpeed "instant": niente delay "sta scrivendo", il typing
    // indicator resta visibile solo fino al primo chunk dello stream.
    if (settings.typingSpeed !== "instant") {
      await sleep(
        TURN_DELAY_MIN_MS + random() * (TURN_DELAY_MAX_MS - TURN_DELAY_MIN_MS),
      );
    }
    yield { type: "typing", conversationId, agentId: item.agent.id };

    const transcript = buildTranscript(
      loadHistory(conversationId, settings.memoryWindow),
      agentsById,
      userName,
    );
    const system = isDirect
      ? item.agent.systemPrompt
      : `${item.agent.systemPrompt}\n\nPartecipanti alla chat: ${allAgents
          .map((a) => a.name)
          .join(", ")}. Tu sei ${item.agent.name}.`;

    // 1 retry con backoff. Gli errori non vengono loggati: le risposte di
    // OpenRouter non dovrebbero contenere la chiave, ma non si rischia.
    let replyText: string | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt === 1) await sleep(RETRY_BACKOFF_MS);
      try {
        const stream = streamReply({
          apiKey: options.apiKey,
          model: item.agent.model,
          system,
          transcript,
        });
        let acc = "";
        for await (const delta of stream.textStream) {
          acc += delta;
          yield { type: "chunk", conversationId, agentId: item.agent.id, delta };
        }
        if (!acc.trim()) throw new Error("Empty reply");
        replyText = acc;
        break;
      } catch {
        // Tentativo fallito: al giro successivo retry, poi messaggio system.
      }
    }

    if (replyText === null) {
      const message = insertSystemMessage(
        conversationId,
        `${item.agent.name} non risponde: riprova tra poco.`,
      );
      yield { type: "system", conversationId, message };
      continue;
    }

    const message = db
      .insert(messages)
      .values({
        conversationId,
        authorType: "agent",
        agentId: item.agent.id,
        content: replyText,
        mentionsUser: mentionsUser(replyText, settings.userHandle),
      })
      .returning()
      .get();
    yield { type: "message", conversationId, message };
    if (item.depth > 0) spawnedTurns++;

    if (isDirect) continue;

    // Loop agente-agente: gli agenti taggati nella risposta (non già in coda
    // in questo giro, escluso chi ha appena parlato) si accodano con
    // probabilità decrescente a ogni salto di profondità. Il cap non si
    // supera mai, anche se i tag continuano.
    const queuedIds = new Set(queue.map((q) => q.agent.id));
    const targets = findMentionedAgents(replyText, allAgents).filter(
      (a) => a.id !== item.agent.id && !queuedIds.has(a.id),
    );
    for (const target of targets) {
      const depth = item.depth + 1;
      const queuedSpawned = queue.filter((q) => q.depth > 0).length;
      if (spawnedTurns + queuedSpawned >= settings.maxAgentTurns) break;
      if (random() < LOOP_PROBABILITY_DECAY ** depth) {
        queue.push({ agent: target, depth });
      }
    }
  }

  yield { type: "done", conversationId };
}

// Ultimi `limit` messaggi in ordine cronologico. Ordinamento per rowid:
// createdAt ha risoluzione al millisecondo e non distingue raffiche nello
// stesso istante.
function loadHistory(conversationId: string, limit: number): Message[] {
  const rows = db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(sql`rowid DESC`)
    .limit(limit)
    .all();
  return rows.reverse();
}

// AgentId degli ultimi speaker agente, dal più recente, deduplicati
// (per boost "risposta diretta" e cooldown in decide.ts).
function recentAgentSpeakers(history: Message[]): string[] {
  const ids: string[] = [];
  for (let i = history.length - 1; i >= 0; i--) {
    const m = history[i];
    if (m.authorType === "agent" && m.agentId && !ids.includes(m.agentId)) {
      ids.push(m.agentId);
    }
  }
  return ids;
}

// Trascrizione "Nome: testo" degli ultimi N messaggi; l'utente appare con
// l'handle configurato (senza "@", passato come `userName`), i messaggi
// system non entrano nel contesto (non sono battute di conversazione).
function buildTranscript(
  history: Message[],
  agentsById: Map<string, Agent>,
  userName: string,
): string {
  return history
    .filter((m) => m.authorType !== "system")
    .map((m) => {
      if (m.authorType === "user") return `${userName}: ${m.content}`;
      const name =
        (m.agentId && agentsById.get(m.agentId)?.name) || "Agente";
      return `${name}: ${m.content}`;
    })
    .join("\n");
}

function insertSystemMessage(conversationId: string, content: string): Message {
  return db
    .insert(messages)
    .values({ conversationId, authorType: "system", content })
    .returning()
    .get();
}
