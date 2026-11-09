# Task 08 — Chat UI (bolle, typing, composer)

**Stato:** da_fare

**Dipende da:** Task 06, Task 07

**Obiettivo:** l'esperienza di chat completa: bolle iMessage-like, streaming live, typing indicator, composer con tag e modalità "ask everyone".

## Deliverable

- `components/message-list.tsx`: scroll automatico in basso, separatori data, bolle:
  - Utente: allineata destra, colore primario
  - Agente: sinistra, colore bolla dell'agente, emoji avatar + nome sopra (nella stanza di gruppo; in direct avatar+ nome solo in header)
  - `system`: centrata, grigia, corsiva
  - `@Nome` evidenziato (chip colorato); messaggi con `mentionsUser` → bordo/sfondo accentuato ("ti hanno taggato")
- `components/streaming-bubble.tsx`: bolla che si riempie token per token durante gli eventi SSE `chunk`/`typing`
- `components/typing-indicator.tsx`: "Vipera sta scrivendo..." con dots animati, mostrato durante delay+typing di ogni agente in coda
- `components/composer.tsx`:
  - Textarea multilinea (Enter invia, Shift+Enter a capo), auto-resize
  - Digitando `@` → popup autocomplete filtrato sui nomi agenti (+ handle utente escluso), inserimento del tag completo
  - Toggle **"Ask everyone"** (icona megafono o simile): one-shot, si evidenzia quando attivo, invia con `askEveryone: true` e si resetta
  - Disabilitato con placeholder esplicativo quando `/api/key-status` → `none` + banner in cima alla chat con link a settings
- Client SSE: hook `useConversationEvents(id)` che apre `/events`, aggiorna lista messaggi/typing in tempo reale, riconnette con backoff
- localStorage: hook `useOpenRouterKey()` (read/write, header `x-openrouter-key` su ogni fetch API)

## Note

- Sequenza rigorosa: mai due bolle agente in streaming contemporanee (l'orchestratore è sequenziale, la UI riflette gli eventi così come arrivano).
- Dopo `done`, invalidare SWR dei messaggi e delle conversazioni (anteprima sidebar).
- Gestione optimistic del messaggio utente: appare subito, riconciliato al 202.

## Criteri di accettazione

- [ ] Flusso completo: scrivo nel gruppo → la mia bolla appare → typing indicator → risposte in sequenza → persistenza al refresh
- [ ] `@` autocomplete inserisce il tag; la risposta dell'agente taggato arriva sempre
- [ ] Toggle Ask everyone → rispondono tutti, poi toggle spento
- [ ] Un agente che tagga `@Tu` → bolla evidenziata
- [ ] Senza chiave: banner + composer disabilitato; salvata la chiave in settings → tutto si sblocca senza reload manuale
