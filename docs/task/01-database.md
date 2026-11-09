# Task 01 — Database (Drizzle + better-sqlite3)

**Stato:** da_fare

**Dipende da:** Task 00

**Obiettivo:** schema SQLite tipizzato, client DB, migrazioni, seed dei 5 agenti default.

## Deliverable

- Dipendenze: `drizzle-orm`, `better-sqlite3`; dev: `drizzle-kit`, `@types/better-sqlite3`
- `drizzle.config.ts` (dialect sqlite, dbCredentials `./botparty.db`)
- `lib/db/schema.ts`:
  - `agents`: `id` (text, cuid), `name` (text **unique**), `emoji` (text), `color` (text, hex), `systemPrompt` (text), `loquacity` (integer 0-100), `model` (text, default `openrouter/free`), `isDefault` (integer bool), `createdAt` (integer timestamp)
  - `conversations`: `id`, `type` (text: `group` | `direct`), `agentId` (text nullable → FK agents, solo per direct), `createdAt`
  - `messages`: `id`, `conversationId` (FK), `authorType` (text: `user` | `agent` | `system`), `agentId` (nullable FK), `content` (text), `mentionsUser` (integer bool, default false), `createdAt`
- `lib/db/index.ts`: client better-sqlite3 singleton (disabilitare cache per route handlers), esporta `db`
- Script: `db:generate` (drizzle-kit generate), `db:migrate` (esegue migrazioni), `db:seed` (seed sotto)
- Seed `lib/db/seed.ts`: inserisce la stanza di gruppo (unica, `type=group`) e i 5 agenti default se assenti:

| Nome | Emoji | Colore | Loquacità | Archetipo |
|------|-------|--------|-----------|-----------|
| Salomone | 🦉 | #3B82F6 | 40 | saggio, calmo, cita fatti |
| Vipera | 🐍 | #EF4444 | 55 | provocatore, bastian contrario, sarcastico |
| Giotto | 🎉 | #22C55E | 80 | entusiasta, emoji, si gasa per tutto |
| Cassandra | 🔮 | #8B5CF6 | 45 | realista/pessimista, vede i rischi |
| Sketche | 🤡 | #EAB308 | 65 | comico, non prende nulla sul serio |

- System prompt in **italiano**, 2-4 frasi per agente, che includano: personalità, stile di scrittura, istruzione di rispondere breve (1-3 frasi, stile chat), istruzione a taggare altri con `@Nome` quando pertinente.

## Note

- Niente ORM-side cascade complicati: delete agent → i suoi messaggi restano (agentId reso nullable o kept as-is per storico).
- `botparty.db` vive in root ed è gitignored (task 00).

## Criteri di accettazione

- [ ] `pnpm db:generate && pnpm db:migrate && pnpm db:seed` girano senza errori
- [ ] Il DB contiene 1 conversazione `group` e 5 agenti con i dati della tabella
- [ ] Rilanciare il seed è idempotente (nessun duplicato)
