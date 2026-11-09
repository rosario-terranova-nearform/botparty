# Task 06 — API chat (conversazioni, messaggi, SSE)

**Stato:** da_fare

**Dipende da:** Task 05

**Obiettivo:** REST per conversazioni e messaggi + stream SSE degli eventi dell'orchestratore.

## Deliverable

- `GET /api/conversations` → gruppo (pinned) + tutte le direct, ognuna con `{ id, type, agent?, lastMessage?: { content, createdAt, authorName } }` per l'anteprima in sidebar
- `POST /api/conversations/direct` body `{ agentId }` → get-or-create della chat 1:1 con quell'agente → `{ id }`
- `GET /api/conversations/[id]/messages` → ultimi 200 messaggi ordinati cronologicamente, con dati agente (nome, emoji, colore) join
- `POST /api/conversations/[id]/messages` body `{ content, askEveryone? }`:
  1. Valida, risolve chiave (401 pulito se assente)
  2. Persiste il messaggio utente
  3. Lancia l'orchestratore in background (fire-and-forget, non bloccare la risposta)
  4. Risponde 202 con `{ messageId }`
- `GET /api/conversations/[id]/events` → SSE: sottoscrive gli eventi dell'orchestratore per quella conversazione (`typing`, chunk di streaming, `message` finale, `system`, `done`); keep-alive ogni 15s; chiusura pulita su disconnect
- `POST /api/conversations/[id]/clear` → svuota i messaggi (anche per il gruppo)
- `DELETE /api/conversations/[id]` → solo se `type=direct` (403 sul gruppo)

## Note

- **Single-flight**: se l'orchestratore sta già girando per quella conversazione, il nuovo messaggio utente viene accodato e processato dopo il giro corrente (una coda per conversazione, in-memory Map).
- Streaming token: l'orchestratore emette anche chunk parziali (`typing` con testo parziale o evento `chunk` dedicato) perché la bolla si riempia live.
- Gruppo unico: trovare/creare la conversazione `group` all'avvio (o lazy al primo accesso).

## Criteri di accettazione

- [ ] POST messaggio nel gruppo → 202, poi gli eventi SSE arrivano in sequenza (typing → message... → done) e i messaggi risultano persistiti
- [ ] POST in direct → l'agente risponde sempre
- [ ] DELETE sul gruppo → 403; DELETE su direct → sparisce dalla lista
- [ ] Doppio POST rapido → secondo messaggio processato dopo il primo giro, niente race
- [ ] Senza chiave → 401 con codice errore dedicato (la UI mostrerà il banner)
