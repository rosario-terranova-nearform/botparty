# Task 10 — Polish & QA finale

**Stato:** da_fare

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

- [ ] Primo avvio senza chiave: banner visibile, composer disabilitato, rubrica navigabile
- [ ] Messaggio nel gruppo senza tag: a volte silenzio, a volte risposte
- [ ] `@Vipera ciao` → Vipera risponde sempre
- [ ] Ask everyone → tutti e 5 in sequenza
- [ ] Agenti che si taggano: stop entro 5 turni
- [ ] Direct chat: risposta immediata, niente intromissioni
- [ ] Refresh a metà streaming: stato consistente (messaggi salvati ci sono)
- [ ] Chiave sbagliata: retry, poi bolla di sistema, chat non bloccata
- [ ] Switch EN↔IT su tutte le schermate
- [ ] Viewport stretto: navigazione lista/chat ok
- [ ] Clear history e delete direct funzionano
- [ ] `pnpm build && pnpm start` → app pienamente funzionale

## Criteri di accettazione

- [ ] Tutta la QA checklist spuntata
- [ ] Build senza warning bloccanti
- [ ] Nessun file/codice di test residuo
