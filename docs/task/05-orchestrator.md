# Task 05 — Orchestratore (motore dei turni)

**Stato:** da_fare

**Dipende da:** Task 01, Task 03

**Obiettivo:** il cuore della simulazione: decide chi parla, genera le risposte in sequenza, gestisce tag tra agenti, retry e silenzio. Pura logica server in `lib/orchestrator/`, senza HTTP: le API (task 06) la chiamano.

## Deliverable

- `lib/orchestrator/mentions.ts`: parsing `@Nome` case-insensitive contro la lista agenti attivi (match greedy su nomi con spazi); rileva anche l'handle utente (default `@Tu`, da settings) → flag `mentionsUser`
- `lib/orchestrator/decide.ts`: selezione responder per un messaggio nella stanza di gruppo:
  - Agente taggato → sempre in coda (ordine di apparizione nel testo)
  - Non taggato → `random() < loquacity/100`, con **boost**: +0.25 se il messaggio contiene `?`, +0.20 se risponde a una sua battuta recente (era l'ultimo agente a parlare o è citato); cap a 0.95
  - **Cooldown**: se l'agente è tra gli ultimi 2 speaker, probabilità dimezzata
  - Nessun superstite e nessun tag → **silenzio** (coda vuota, nessun errore)
  - `askEveryone: true` (dal composer) → tutti gli agenti attivi in coda, ordine random
- `lib/orchestrator/run.ts`: esecuzione della coda come async generator che emette eventi `{ type: 'typing' | 'message' | 'system' | 'done', ... }`:
  - Per ogni turno: delay random 500-2000ms → emit `typing` (con agentId) → costruisce contesto → `streamAgentReply` → accumula testo → salva messaggio su DB → emit `message`
  - Contesto: system prompt agente + trascrizione ultimi N messaggi (default 50, da settings) formato `Nome: testo`, utente come handle configurato
  - Dopo ogni messaggio agente: parsing `@Nome` nel testo → agenti taggati (non ancora in coda in questo giro) aggiunti alla coda
  - **Limiti loop**: max turni agente-agente per messaggio utente (default 5, da settings); la probabilità di continuare decadde ×0.7 a ogni salto di profondità; mai superare il cap anche se i tag continuano
  - **Errori**: 1 retry con backoff 3s; se fallisce ancora → emit `system` ("X non risponde: riprova tra poco") salvato come messaggio `system`, e la coda prosegue
- Chat 1:1: path separato e semplice — l'agente risponde sempre, niente loquacità, niente tag in uscita processati, nessun altro agente coinvolto

## Note

- Tipi evento condivisi in `lib/orchestrator/events.ts` (usati anche da SSE nel task 06 e dalla UI nel task 08).
- Tutto testabile senza HTTP: `run()` prende conversationId + messaggio e ritorna l'async generator.
- Le impostazioni globali (max turni, finestra memoria, handle) vengono lette da una tabella/modulo settings: se il task 09 non è pronto, costanti in `lib/settings.ts` con i default concordati (5 turni, 50 messaggi, `@Tu`).

## Criteri di accettazione

- [ ] Script di prova (`scripts/test-orchestrator.ts` con chiave reale): messaggio con `@Vipera` → Vipera risponde, ordine e persistenza corretti
- [ ] Messaggio senza tag ripetuto più volte → a volte silenzio, a volte 1-2 risposte (loquacità rispettata grossolanamente)
- [ ] Due agenti che si taggano → il giro si ferma entro il cap di 5 turni
- [ ] Chiave invalida → retry poi messaggio `system`, coda non bloccata
