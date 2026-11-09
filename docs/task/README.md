# botparty — Piano di implementazione

Chat di gruppo con N agenti LLM (modelli free di OpenRouter), ognuno con personalità propria, stile iMessage. Stack: Next.js 15 (App Router) + TypeScript + pnpm, Tailwind + shadcn/ui, Drizzle + better-sqlite3, Vercel AI SDK, next-intl (en default + it).

I task sono **sequenziali**: ognuno dipende dal precedente. Non iniziare un task se quello prima non soddisfa i suoi criteri di accettazione.

## Stato dei task

Ogni task ha un campo `**Stato:**` subito sotto il titolo, con questi valori possibili:

- `da_fare` — non ancora iniziato
- `fatto` — completato, con tutti i criteri di accettazione verificati

Quando completi un task: imposta `**Stato:** fatto` nel suo file e aggiorna la colonna Stato nella tabella qui sotto.

## Sequenza

| # | Task | Output | Stato |
|---|------|--------|-------|
| 00 | [Scaffold progetto](./00-scaffold.md) | Next.js app che gira in locale | da_fare |
| 01 | [Database](./01-database.md) | Schema Drizzle + seed 5 agenti default | da_fare |
| 02 | [i18n](./02-i18n.md) | next-intl con en/it, locale in cookie | da_fare |
| 03 | [OpenRouter + AI SDK](./03-openrouter.md) | Helper chiave, /api/models, streaming base | da_fare |
| 04 | [API agenti](./04-agents-api.md) | CRUD rubrica + restore defaults | da_fare |
| 05 | [Orchestratore](./05-orchestrator.md) | Motore turni: loquacità, tag, loop agente-agente | da_fare |
| 06 | [API chat](./06-chat-api.md) | Conversazioni, messaggi, SSE eventi | da_fare |
| 07 | [App shell](./07-app-shell.md) | Sidebar + routing + layout responsive | da_fare |
| 08 | [Chat UI](./08-chat-ui.md) | Bolle, typing indicator, composer, autocomplete @ | da_fare |
| 09 | [Impostazioni](./09-settings.md) | Rubrica editabile + impostazioni generali | da_fare |
| 10 | [Polish & QA](./10-polish.md) | Empty states, errori, build pulita | da_fare |

## Decisioni globali (riassunto)

- **Chiave OpenRouter**: `.env.local` come default, override da UI salvato in localStorage e inviato come header `x-openrouter-key`.
- **Persistenza**: SQLite file `botparty.db` in root (gitignored). Tabelle: `agents`, `conversations`, `messages`.
- **Agenti default**: Salomone (saggio), Vipera (provocatore), Giotto (entusiasta), Cassandra (realista), Sketche (comico). System prompt in **italiano** (indipendente dalla lingua UI).
- **Orchestrazione**: taggato → risponde sempre; non taggato → tiro su loquacità con boost (domande, risposte dirette) e cooldown; silenzio possibile; loop agente-agente max 5 turni con probabilità decrescente; risposte in sequenza con delay 0.5-2s e typing indicator proporzionale.
- **Chat 1:1**: risposta sempre e subito, storia separata dal gruppo.
- **Memoria**: finestra scorrevole ultimi 50 messaggi, trascrizione "Nome: testo".
- **Errori LLM**: 1 retry automatico, poi bolla di sistema in chat e la coda continua.
- **UI**: inglese default + italiano via next-intl (cookie, no URL routing); handle utente default `@Tu` (configurabile); desktop-first.
