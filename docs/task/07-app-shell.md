# Task 07 — App shell (layout, sidebar, routing)

**Stato:** da_fare

**Dipende da:** Task 02, Task 06

**Obiettivo:** scheletro visivo dell'app stile WhatsApp/iMessage: sidebar conversazioni + pannello principale, routing, responsive base.

## Deliverable

- Route:
  - `/` → redirect a `/chat/group` (risolve l'id della stanza di gruppo)
  - `/chat/[id]` → pagina conversazione (gruppo o direct)
  - `/settings` → pagina impostazioni (contenuti nel task 09, qui solo guscio e navigazione)
- `components/sidebar.tsx`: header app (nome + link settings), sezione pinned "The Gang" (o nome stanza), lista chat direct con emoji avatar, nome agente, anteprima ultimo messaggio, timestamp relativo; item attivo evidenziato; bottone/delete su hover per le direct
- `components/chat-header.tsx`: emoji+nome (o nome stanza + conteggio agenti), sottotitolo tipo "5 agents" / "Direct chat"
- Layout a due colonne: sidebar fissa 320px su desktop; sotto i 768px si naviga avanti/indietro (lista ↔ chat) con back button
- Fetch dati via React Query o SWR (scegli **SWR**: leggero, già in famiglia Vercel): hook `useConversations()` con refresh su eventi SSE
- Empty state iniziale: nessuna direct → sidebar con solo il gruppo e hint tradotto

## Note

- Tutte le stringhe via `useTranslations` (task 02): nessun testo hardcoded.
- shadcn: usa `ScrollArea`, `Avatar` (con fallback emoji), `Separator`, `Button`.
- La rubrica vive in `/settings`, la sidebar mostra solo conversazioni esistenti: aprire una direct nuova parte dalla rubrica (task 09).

## Criteri di accettazione

- [ ] Navigazione gruppo ↔ direct ↔ settings senza refresh di pagina
- [ ] Anteprima ultimo messaggio aggiornata dopo uno scambio
- [ ] Su viewport stretto la sidebar cede il posto alla chat e si torna indietro col back button
- [ ] Nessuna stringa letterale nel markup (tutto da `messages/*.json`)
