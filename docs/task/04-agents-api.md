# Task 04 — API agenti (rubrica)

**Stato:** da_fare

**Dipende da:** Task 01

**Obiettivo:** CRUD completo degli agenti, validazione, restore dei default.

## Deliverable

- `lib/validation.ts`: schema zod agente — `name` (1-30 char, univoco case-insensitive, no `@` per evitare ambiguità nei tag), `emoji` (1 grapheme), `color` (hex), `systemPrompt` (10-2000 char), `loquacity` (int 0-100), `model` (string non vuota)
- `GET /api/agents` → lista ordinata per nome
- `POST /api/agents` → crea (409 se nome duplicato); colore auto-assegnato da palette se omesso
- `PATCH /api/agents/[id]` → aggiorna campi (stesse validazioni; 409 su conflitto nome)
- `DELETE /api/agents/[id]` → elimina; se esistono conversazioni `direct` con l'agente, eliminarle (i messaggi di gruppo restano)
- `POST /api/agents/restore-defaults` → upsert dei 5 default per nome (ripristina prompt/loquacità/colore originali dei default, NON tocca gli agenti custom)

## Note

- Risposte JSON consistenti: `{ data }` / `{ error: { code, message } }`.
- Il nome univoco è ciò che permette il parsing `@Nome` affidabile: non lesinare sui controlli.
- Gli agenti default sono editabili e cancellabili come gli altri: `restore-defaults` è l'unico modo per riaverli.

## Criteri di accettazione

- [ ] CRUD completo via curl/REST client: create → read → update → delete
- [ ] Nome duplicato (anche con case diverso) → 409
- [ ] `loquacity: 150` → 400 con errore chiaro
- [ ] Dopo delete di un default, `restore-defaults` lo ricrea; gli agenti custom sopravvivono
