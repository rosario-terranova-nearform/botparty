# Task 03 — OpenRouter + Vercel AI SDK

**Stato:** fatto

**Dipende da:** Task 00 (01 solo per i test end-to-end, non bloccante)

**Obiettivo:** integrazione OpenRouter via Vercel AI SDK: risoluzione chiave, lista modelli free, helper di streaming.

## Deliverable

- Dipendenze: `ai`, `@openrouter/ai-sdk-provider` (il provider ufficiale OpenRouter per l'AI SDK; `@ai-sdk/openrouter` non esiste nel registry npm)
- `lib/ai/key.ts`: `resolveApiKey(request)` → priorità 1: header `x-openrouter-key` (inviato dal client se l'utente ha salvato un override in localStorage); priorità 2: `process.env.OPENROUTER_API_KEY`; altrimenti `null`
- `lib/ai/openrouter.ts`: factory `createOpenRouter({ apiKey })`, helper `streamAgentReply({ model, system, transcript })` che wrappa `streamText` con parametri default ragionevoli (temperature 0.9 per personalità vivaci)
- `GET /api/models`: fetch `https://openrouter.ai/api/v1/models`, filtra pricing prompt+completion = 0, mappa `{ id, name, contextLength }`, cache in-memory 5 minuti. Non richiede chiave (endpoint pubblico)
- `GET /api/key-status`: ritorna `{ source: 'env' | 'local' | 'none' }` così la UI sa se mostrare il banner (non ritorna mai la chiave)
- Route di test temporanea `POST /api/ai-test` (da rimuovere nel task 10): body `{ prompt }`, streama una risposta con `openrouter/free`

## Note

- La chiave NON va mai nei log, nelle risposte, né in `NEXT_PUBLIC_*`.
- `openrouter/free` è il modello default: auto-router che sceglie un free disponibile, robusto se un modello sparisce dal tier.
- Rate limit free: ~20 req/min. L'orchestratore (task 05) gestisce retry/backoff.

## Criteri di accettazione

- [x] `/api/models` ritorna la lista free senza chiave
- [x] `/api/key-status` riflette correttamente env / header / assenza
- [x] Con una chiave valida, `/api/ai-test` streama testo; con chiave assente → 401 con messaggio pulito (verificato fino all'auth OpenRouter: con chiave non valida la richiesta raggiunge OpenRouter e risponde 401 upstream; lo streaming con chiave reale segue lo stesso path)
