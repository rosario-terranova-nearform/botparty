# AGENTS.md — botparty

## Cos'è

botparty è una web app locale di **chat di gruppo con N agenti LLM**, ognuno con una personalità distinta e personalizzabile. Simula una chat reale: gli agenti rispondono in base a una probabilità di "loquacità", possono essere taggati con `@Nome`, si taggano tra loro, e a volte non risponde nessuno. Esistono anche chat 1:1 con il singolo agente (stile rubrica WhatsApp).

I modelli arrivano dal **free tier di OpenRouter** tramite **Vercel AI SDK**. App solo locale (`pnpm dev`), nessun deploy previsto.

## Stack

- **Next.js 16** (App Router) + TypeScript + **pnpm** (unico package manager, non usare npm/yarn)
- **Tailwind CSS v4** + **shadcn/ui** CLI v4, base `radix`, style `radix-nova` (erede di "new-york"), base color neutral, CSS variables (componenti in `components/ui/`)
- **Drizzle ORM** + **better-sqlite3** → DB file `botparty.db` in root (gitignored)
- **Vercel AI SDK** (`ai`, `@openrouter/ai-sdk-provider`) per lo streaming
- **next-intl** per i18n: UI in inglese (default) e italiano, locale in cookie (nessun URL routing)
- **SWR** per il data fetching client

## Fonte di verità

`docs/task/` contiene il piano di implementazione in **task sequenziali numerati** (00 → 10). Ogni file ha dipendenze, deliverable e criteri di accettazione. **Implementa i task in ordine**, uno alla volta, e verifica i criteri di accettazione prima di passare al successivo. Se devii da una decisione lì scritta, aggiorna il task file e questo AGENTS.md.

Ogni task file ha un campo `**Stato:**` subito sotto il titolo, con valori `da_fare` oppure `fatto` (task completato con criteri di accettazione verificati). La tabella in `docs/task/README.md` riporta lo stato di tutti i task. **Quando completi un task, aggiorna entrambi**: il campo nel task file e la colonna Stato nel README.

## Architettura (target)

```
app/                pagine (/chat/[id], /settings) e API routes
app/api/            REST + SSE (agents, conversations, messages, events, models, settings)
components/         UI app-specifica (sidebar, message-list, composer, ...)
lib/db/             client better-sqlite3 + schema Drizzle (agents, conversations, messages, settings)
lib/orchestrator/   motore dei turni: mentions, decide (loquacità), run (coda sequenziale)
lib/ai/             OpenRouter factory + risoluzione chiave
i18n/               config (locales, cookie), request.ts (next-intl), actions.ts (setLocale)
messages/           en.json, it.json
drizzle/            migrazioni
```

## Decisioni chiave (non rinegoziare senza motivo)

- **Chiave OpenRouter**: default da `.env.local`, override da UI salvato in **localStorage** e inviato come header `x-openrouter-key`. Mai in `NEXT_PUBLIC_*`, mai nei log, mai persistita sul server.
- **Modello default**: `openrouter/free` (auto-router del free tier). Lista modelli fetchata da `/api/models` (pubblica, filtrata a costo zero, cache 5 min).
- **Orchestrazione** (`lib/orchestrator/`, logica pura senza HTTP):
  - Agente taggato → risponde sempre. Non taggato → tiro `loquacity%` con boost (domande, risposte dirette) e cooldown.
  - **Il silenzio è una feature**: se nessuno passa il tiro e nessuno è taggato, non risponde nessuno.
  - Loop agente-agente: parsing `@Nome` nelle risposte, **max 5 turni** (configurabile), probabilità decrescente ×0.7.
  - Risposte **in sequenza** (mai in parallelo): delay 0.5-2s + typing indicator proporzionale alla lunghezza.
  - Errori LLM: 1 retry con backoff 3s, poi messaggio `system` in chat e la coda continua.
- **Chat 1:1**: l'agente risponde sempre e subito; storia separata dalla stanza di gruppo.
- **Memoria**: finestra scorrevole ultimi 50 messaggi (configurabile), trascrizione `Nome: testo`.
- **Agenti default**: Salomone 🦉 (saggio), Vipera 🐍 (provocatore), Giotto 🎉 (entusiasta), Cassandra 🔮 (realista), Sketche 🤡 (comico). System prompt in **italiano** a prescindere dalla lingua UI. Editabili/cancellabili; `POST /api/agents/restore-defaults` li ripristina.
- **Nomi agente univoci** (case-insensitive, no `@`): sono il meccanismo di tagging.
- **Handle utente**: default `@Tu`, configurabile; i messaggi che lo contengono vengono evidenziati.

## Convenzioni di codice

- TypeScript strict; validazione input API con **zod**; form con react-hook-form + zod resolver.
- Risposte API consistenti: `{ data }` oppure `{ error: { code, message } }`.
- **Nessuna stringa UI hardcoded**: tutto via `useTranslations` / `messages/*.json` (entrambe le lingue vanno aggiornate insieme).
- Componenti shadcn esistenti prima di inventarne di nuovi; stile `radix-nova` (shadcn CLI v4: la base `radix` è l'erede di "new-york"), CSS variables.
- Commit solo se richiesto esplicitamente dall'utente.

## Comandi

```bash
pnpm dev            # dev server (localhost:3000)
pnpm build          # build produzione (deve restare pulita)
pnpm db:generate    # genera migrazioni Drizzle
pnpm db:migrate     # applica migrazioni
pnpm db:seed        # seed: stanza gruppo + 5 agenti default (idempotente)
```

## Note operative

- L'app deve funzionare anche **senza chiave** (banner + composer disabilitato, rubrica e impostazioni navigabili).
- Single-flight per conversazione: un giro dell'orchestratore alla volta, i messaggi utente arrivati durante un giro vengono accodati.
- Il gruppo è unico e non cancellabile (solo clear history); le direct si creano dalla rubrica e si cancellano dalla sidebar.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
