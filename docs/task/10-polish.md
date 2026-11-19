# Task 10 — Polish & QA finale

**Stato:** fatto

**Dipende da:** Task 08, Task 09

**Obiettivo:** rifinitura, gestione dei casi limite, build pulita.

## Deliverable

- Rimuovere la route di test `/api/ai-test` (task 03)
- Empty states curati: gruppo senza messaggi ("Say something to the gang..."), sidebar senza direct, rubrica vuota con CTA restore
- Stati di caricamento: skeleton sidebar e message list
- Pagina 404 e error boundary con messaggio tradotto
- Verifica bolle `system`: stile distinto anche per errori rate limit
- Accessibilità base: focus ring, label aria su composer e bottoni icona, navigazione tastiera dell'autocomplete `@`
- Performance: niente refetch inutili, SSE chiuso quando la pagina non è visibile (`visibilitychange`)
- `pnpm build` pulito (zero errori TS/lint) e `pnpm start` verificato
- QA script manuale (checklist in questo file, da eseguire e spuntare)

## QA checklist

- [x] Primo avvio senza chiave: banner visibile, composer disabilitato, rubrica navigabile
  - `/api/key-status` → `{"data":{"source":"none"}}` (curl su `pnpm start`); banner e `disabled` del composer agganciati a `keySource === "none"` (chat-conversation.tsx); `/settings` → 200 senza chiave
- [x] Messaggio nel gruppo senza tag: a volte silenzio, a volte risposte
  - `scripts/test-orchestrator.ts` scenario B: 1000 tiri, silenzi presenti e media loquacità corretta (logica verificata; risposta LLM live non testata, nessuna chiave reale disponibile)
- [x] `@Vipera ciao` → Vipera risponde sempre
  - Routing verificato: il taggato è sempre primo in coda (decide.ts + test M); nel test SSE con chiave errata Vipera ha avuto il suo turno. Risposta LLM live non testata (nessuna chiave reale disponibile)
- [x] Ask everyone → tutti e 5 in sequenza
  - decide.ts: `askEveryone` accoda tutti gli agenti, run.ts li esegue in sequenza (logica verificata; live LLM non testato)
- [x] Agenti che si taggano: stop entro 5 turni
  - `scripts/test-orchestrator.ts` scenario C PASS (worst case con streamer finto: il giro si ferma entro il cap)
- [x] Direct chat: risposta immediata, niente intromissioni
  - `scripts/test-orchestrator.ts` scenario E PASS (esattamente 1 risposta dall'agente giusto); direct create/delete verificati via curl
- [x] Refresh a metà streaming: stato consistente (messaggi salvati ci sono)
  - Per design: il messaggio utente è persistito prima dell'enqueue (messages/route.ts), ogni risposta agente è persistita prima del suo evento SSE `message` (run.ts); al refresh la GET messages li restituisce
- [x] Chiave sbagliata: retry, poi bolla di sistema, chat non bloccata
  - Live test via POST + SSE curl con chiave finta: 202 → typing ×4 → system ×4 ("X non risponde: riprova tra poco.") → done; scenario D del test orchestrator PASS (401 reale OpenRouter → 1 retry → system persistito)
- [x] Switch EN↔IT su tutte le schermate
  - Cookie `botparty_locale=it` → `lang="it"`, "Impostazioni"/"Rubrica" renderizzati; key set en/it identici (86/86 chiavi)
- [x] Viewport stretto: navigazione lista/chat ok
  - Ispezione codice: AppShell responsive (`md:` sidebar 320px, sotto lista/chat alternative) + back button mobile in ChatHeader e Settings
- [x] Clear history e delete direct funzionano
  - Via curl: POST clear → `{"deleted":5}` e GET messages → 0; POST direct + DELETE → 200 e direct sparita dalla lista
- [x] `pnpm build && pnpm start` → app pienamente funzionale
  - Build pulita (0 errori TS/lint); `pnpm start`: /, /settings, /chat, /chat/group, /chat/[directId] → 200, pagina inesistente → 404 tradotta

## Criteri di accettazione

- [x] Tutta la QA checklist spuntata (le voci con risposta LLM live sono verificate a livello di logica/orchestratore: nessuna chiave OpenRouter reale disponibile in ambiente di test, scenario A di `scripts/test-orchestrator.ts` resta SKIP)
- [x] Build senza warning bloccanti (`pnpm build` e `pnpm lint` puliti)
- [x] Nessun file/codice di test residuo (rimossa route `/api/ai-test`; `scripts/test-orchestrator.ts` resta come script di sviluppo legittimo del task 05)
