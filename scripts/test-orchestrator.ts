/**
 * Test end-to-end dell'orchestratore (task 05).
 *
 * Uso: pnpm tsx scripts/test-orchestrator.ts
 *
 * Scenari (criteri di accettazione del task):
 *  A. Messaggio con @Vipera e chiave reale → Vipera risponde per prima,
 *     ordine e persistenza corretti. SKIP se non c'è chiave.
 *  B. Messaggi senza tag ripetuti → a volte silenzio, a volte risposte
 *     (statistica su decideResponders, niente rete).
 *  C. Agenti che si taggano a catena (streamer finto) → il giro si ferma
 *     entro il cap di SETTINGS.maxAgentTurns.
 *  D. Chiave invalida → 1 retry, poi messaggio system, coda non bloccata.
 *  E. Chat direct (streamer finto) → l'agente risponde sempre, 1 solo turno.
 *
 * I messaggi/conversazioni creati nel DB vengono rimossi alla fine.
 */
import { readFileSync } from "node:fs";
import { eq, inArray, sql } from "drizzle-orm";
import { streamAgentReply } from "@/lib/ai/openrouter";
import { db } from "@/lib/db";
import {
  agents,
  conversations,
  messages,
  type Agent,
} from "@/lib/db/schema";
import { decideResponders } from "@/lib/orchestrator/decide";
import type { OrchestratorEvent } from "@/lib/orchestrator/events";
import { findMentionedAgents, mentionsUser } from "@/lib/orchestrator/mentions";
import { runOrchestrator, type ReplyStreamer } from "@/lib/orchestrator/run";
import { getSettings } from "@/lib/settings";

// Settings correnti (default + override dalla tabella settings): il
// comportamento dell'orchestratore va verificato contro i valori effettivi.
const SETTINGS = getSettings();

let failures = 0;
const createdMessageIds: string[] = [];
let createdDirectId: string | null = null;

function check(label: string, condition: boolean, detail = "") {
  if (condition) {
    console.log(`  PASS ${label}`);
  } else {
    failures++;
    console.error(`  FAIL ${label}${detail ? ` (${detail})` : ""}`);
  }
}

function loadApiKey(): string | null {
  if (process.env.OPENROUTER_API_KEY?.trim()) {
    return process.env.OPENROUTER_API_KEY.trim();
  }
  try {
    const raw = readFileSync(".env.local", "utf8");
    for (const line of raw.split("\n")) {
      const match = line.match(/^\s*OPENROUTER_API_KEY\s*=\s*(.*)\s*$/);
      if (match) return match[1].replace(/^["']|["']$/g, "") || null;
    }
  } catch {
    // .env.local assente
  }
  return null;
}

async function collect(
  gen: AsyncGenerator<OrchestratorEvent>,
): Promise<OrchestratorEvent[]> {
  const events: OrchestratorEvent[] = [];
  for await (const event of gen) events.push(event);
  return events;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`timeout dopo ${ms}ms`)), ms),
    ),
  ]);
}

function ofType<T extends OrchestratorEvent["type"]>(
  events: OrchestratorEvent[],
  type: T,
) {
  return events.filter(
    (e): e is Extract<OrchestratorEvent, { type: T }> => e.type === type,
  );
}

function insertUserMessage(conversationId: string, content: string) {
  const message = db
    .insert(messages)
    .values({
      conversationId,
      authorType: "user",
      content,
      mentionsUser: mentionsUser(content, SETTINGS.userHandle),
    })
    .returning()
    .get();
  createdMessageIds.push(message.id);
  return message;
}

// Streamer finto: ogni risposta tagga TUTTI gli agenti per nome, massima
// pressione di loop per verificare il cap.
function makeTagAllStreamer(names: string[]): ReplyStreamer {
  return () => ({
    textStream: (async function* () {
      yield "interessante, che ne dite ";
      yield names.map((n) => `@${n}`).join(" ");
      yield "?";
    })(),
  });
}

function fakeAgent(name: string): Agent {
  return {
    id: `fake-${name}`,
    name,
    emoji: "🧪",
    color: "#000000",
    systemPrompt: "",
    loquacity: 0,
    model: "openrouter/free",
    isDefault: false,
    createdAt: new Date(),
  };
}

async function main() {
  const apiKey = loadApiKey();
  const group = db
    .select()
    .from(conversations)
    .where(eq(conversations.type, "group"))
    .get();
  if (!group) {
    throw new Error("Stanza di gruppo assente: esegui pnpm db:seed");
  }
  const allAgents = db.select().from(agents).all();
  const byName = new Map(allAgents.map((a) => [a.name, a]));
  const vipera = byName.get("Vipera");
  const giotto = byName.get("Giotto");
  const cassandra = byName.get("Cassandra");
  if (!vipera || !giotto || !cassandra) {
    throw new Error("Agenti default mancanti: esegui pnpm db:seed");
  }

  // --- Scenario M: parsing delle menzioni ---------------------------------
  console.log("\nM. Parsing @Nome (mentions.ts)");
  {
    const marco = fakeAgent("Marco");
    const marcoRossi = fakeAgent("Marco Rossi");
    check(
      "M: tag semplice",
      findMentionedAgents("@Vipera ciao", allAgents)[0]?.id === vipera.id,
    );
    check(
      "M: case-insensitive",
      findMentionedAgents("@VIPERA ciao", allAgents)[0]?.id === vipera.id,
    );
    check(
      "M: due tag, ordine di apparizione",
      findMentionedAgents("Ciao @Vipera e @Salomone", allAgents)
        .map((a) => a.name)
        .join(",") === "Vipera,Salomone",
    );
    check(
      "M: match greedy su nomi con spazi",
      findMentionedAgents("@Marco Rossi ciao", [marco, marcoRossi])[0]?.name ===
        "Marco Rossi",
    );
    check(
      "M: confine di parola dopo il nome",
      findMentionedAgents("@Viperax non è un tag", allAgents).length === 0,
    );
    check(
      "M: niente falsi positivi tipo email",
      findMentionedAgents("scrivi a mail@vipera.com", allAgents).length === 0,
    );
    check(
      "M: mentionsUser con e senza tag",
      mentionsUser("ciao @Tu!", "@Tu") && !mentionsUser("ciao Tu", "@Tu"),
    );
  }

  // --- Scenario A: @Vipera con chiave reale -------------------------------
  console.log("\nA. Messaggio con @Vipera (chiave reale)");
  if (!apiKey) {
    console.log("  SKIP nessuna chiave (env OPENROUTER_API_KEY o .env.local)");
  } else {
    const text = "@Vipera che ne pensi del libero arbitrio?";
    insertUserMessage(group.id, text);
    const events = await withTimeout(
      collect(
        runOrchestrator({ conversationId: group.id, text, apiKey }),
      ),
      300_000,
    );
    const messageEvents = ofType(events, "message");
    const systemEvents = ofType(events, "system");
    createdMessageIds.push(
      ...messageEvents.map((e) => e.message.id),
      ...systemEvents.map((e) => e.message.id),
    );

    check("A: almeno una risposta", messageEvents.length >= 1);
    check(
      "A: Vipera risponde per prima",
      messageEvents[0]?.message.agentId === vipera.id,
      `primo: ${messageEvents[0]?.message.agentId}`,
    );
    check(
      "A: turni entro il cap",
      messageEvents.length <= allAgents.length + SETTINGS.maxAgentTurns,
      `${messageEvents.length} messaggi`,
    );
    check("A: ultimo evento done", events.at(-1)?.type === "done");

    const ids = messageEvents.map((e) => e.message.id);
    const persisted = db
      .select()
      .from(messages)
      .where(inArray(messages.id, ids))
      .all();
    check(
      "A: risposte persistite",
      persisted.length === ids.length,
      `${persisted.length}/${ids.length}`,
    );
    const dbOrder = db
      .select({ id: messages.id })
      .from(messages)
      .where(eq(messages.conversationId, group.id))
      .orderBy(sql`rowid`)
      .all()
      .map((r) => r.id)
      .filter((id) => ids.includes(id));
    check(
      "A: ordine persistenza == ordine eventi",
      JSON.stringify(dbOrder) === JSON.stringify(ids),
    );
  }

  // --- Scenario B: statistica loquacità -----------------------------------
  console.log("\nB. Messaggi senza tag (statistica decideResponders)");
  const TRIALS = 1000;
  let silent = 0;
  let totalResponders = 0;
  let questionResponders = 0;
  for (let i = 0; i < TRIALS; i++) {
    const queue = decideResponders({
      text: "ok, capito.",
      agents: allAgents,
      recentAgentSpeakerIds: [],
    });
    if (queue.length === 0) silent++;
    totalResponders += queue.length;
    questionResponders += decideResponders({
      text: "che ne pensate?",
      agents: allAgents,
      recentAgentSpeakerIds: [],
    }).length;
  }
  const mean = totalResponders / TRIALS;
  const questionMean = questionResponders / TRIALS;
  check("B: a volte silenzio", silent >= 1, `${silent}/${TRIALS} silenzi`);
  check(
    "B: loquacità rispettata grossolanamente",
    mean > 1.5 && mean < 4.5,
    `media ${mean.toFixed(2)} risposte/messaggio`,
  );
  check(
    "B: boost sulle domande",
    questionMean > mean,
    `media con '?': ${questionMean.toFixed(2)}`,
  );

  // --- Scenario C: cap sui loop agente-agente ------------------------------
  console.log("\nC. Loop agente-agente (streamer finto, worst case)");
  {
    const text = "@Giotto dai, inizia tu.";
    insertUserMessage(group.id, text);
    const events = await collect(
      runOrchestrator({
        conversationId: group.id,
        text,
        apiKey: "non-serve",
        streamReply: makeTagAllStreamer(allAgents.map((a) => a.name)),
        random: () => 0, // ogni tiro di probabilità passa: il cap è l'unico freno
        sleep: async () => {},
      }),
    );
    const messageEvents = ofType(events, "message");
    createdMessageIds.push(...messageEvents.map((e) => e.message.id));
    const maxTotal = allAgents.length + SETTINGS.maxAgentTurns;
    check(
      "C: il giro si ferma entro il cap",
      messageEvents.length <= maxTotal,
      `${messageEvents.length} messaggi (max ${maxTotal})`,
    );
    check(
      "C: il loop è davvero partito",
      messageEvents.length > allAgents.length,
      `${messageEvents.length} messaggi`,
    );
    check("C: ultimo evento done", events.at(-1)?.type === "done");
  }

  // --- Scenario D: chiave invalida ----------------------------------------
  console.log("\nD. Chiave invalida (retry poi system, coda non bloccata)");
  {
    let calls = 0;
    const countingStreamer: ReplyStreamer = (opts) => {
      calls++;
      return streamAgentReply(opts);
    };
    const text = "@Vipera ci sei?";
    insertUserMessage(group.id, text);
    const events = await withTimeout(
      collect(
        runOrchestrator({
          conversationId: group.id,
          text,
          apiKey: "sk-invalid-test-key",
          streamReply: countingStreamer,
          random: () => 1, // nessun volontario: solo Vipera (taggata)
          sleep: async () => {},
        }),
      ),
      120_000,
    );
    const messageEvents = ofType(events, "message");
    const systemEvents = ofType(events, "system");
    createdMessageIds.push(...systemEvents.map((e) => e.message.id));

    check("D: 1 tentativo + 1 retry", calls === 2, `${calls} chiamate`);
    check("D: nessuna risposta agente", messageEvents.length === 0);
    check("D: un messaggio system", systemEvents.length === 1);
    check(
      "D: il system cita Vipera",
      systemEvents[0]?.message.content.includes("Vipera") === true,
      systemEvents[0]?.message.content,
    );
    check("D: ultimo evento done", events.at(-1)?.type === "done");
    const persisted = systemEvents[0]
      ? db
          .select()
          .from(messages)
          .where(eq(messages.id, systemEvents[0].message.id))
          .get()
      : undefined;
    check(
      "D: system persistito come authorType system",
      persisted?.authorType === "system",
    );
  }

  // --- Scenario E: chat direct --------------------------------------------
  console.log("\nE. Chat direct (l'agente risponde sempre)");
  {
    const direct = db
      .insert(conversations)
      .values({ type: "direct", agentId: cassandra.id })
      .returning()
      .get();
    createdDirectId = direct.id;
    const text = "Ciao Cassandra, tutto bene?";
    insertUserMessage(direct.id, text);
    const quietStreamer: ReplyStreamer = () => ({
      textStream: (async function* () {
        yield "Tutto bene, grazie.";
      })(),
    });
    const events = await collect(
      runOrchestrator({
        conversationId: direct.id,
        text,
        apiKey: "non-serve",
        streamReply: quietStreamer,
        sleep: async () => {},
      }),
    );
    const messageEvents = ofType(events, "message");
    createdMessageIds.push(...messageEvents.map((e) => e.message.id));

    check(
      "E: esattamente una risposta",
      messageEvents.length === 1,
      `${messageEvents.length} messaggi`,
    );
    check(
      "E: risponde Cassandra",
      messageEvents[0]?.message.agentId === cassandra.id,
    );
    check(
      "E: typing emesso una volta",
      ofType(events, "typing").length === 1,
    );
    check("E: ultimo evento done", events.at(-1)?.type === "done");
  }
}

main()
  .catch((error) => {
    failures++;
    console.error("\nErrore non gestito:", error);
  })
  .finally(() => {
    if (createdMessageIds.length > 0) {
      db.delete(messages).where(inArray(messages.id, createdMessageIds)).run();
    }
    if (createdDirectId) {
      db.delete(conversations).where(eq(conversations.id, createdDirectId)).run();
    }
    console.log(
      failures === 0
        ? "\nTutti i check superati."
        : `\n${failures} check falliti.`,
    );
    process.exit(failures === 0 ? 0 : 1);
  });
