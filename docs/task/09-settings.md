# Task 09 — Impostazioni (rubrica + generali)

**Stato:** da_fare

**Dipende da:** Task 04, Task 07

**Obiettivo:** pagina `/settings` con due sezioni: Rubrica (gestione agenti) e Generali (preferenze app).

## Deliverable

### Sezione Rubrica

- Lista agenti: emoji, nome, badge modello, slider loquacità read-only; azioni edit/delete (delete con `AlertDialog` di conferma)
- Bottone "Add agent" e form di edit (pagina dedicata `/settings/agents/[id]` o sheet laterale, scegli sheet) con campi:
  - **Nome** (validazione univocità lato server, errore inline)
  - **Emoji avatar**: input emoji semplice (native picker del sistema operativo via campo testo con maxlength logico; niente librerie emoji per ora)
  - **Personalità / system prompt**: textarea con contatore caratteri
  - **Loquacità**: slider 0-100 con valore mostrato (`Slider` shadcn)
  - **Modello**: select popolata da `/api/models`, default `openrouter/free` (`Select` shadcn, raggruppare per provider)
  - **Colore bolla**: palette di 8-10 colori predefiniti + swatch selezionato
- Cliccando il nome/avatar di un agente nella lista → "Open chat": get-or-create direct via API e navigazione a `/chat/[id]`
- Bottone "Restore default agents" (con conferma) → `POST /api/agents/restore-defaults`

### Sezione Generali

- **Lingua**: select English/Italiano → server action `setLocale` + refresh
- **Tuo handle**: input testo, default `@Tu` (usato per i tag verso l'utente e nella trascrizione)
- **Chiave OpenRouter**: input password; se `/api/key-status` → `env`, hint "Already set via .env.local — this field overrides it"; salvataggio in localStorage (mai sul server)
- **Max agent-agent turns**: number input 0-20, default 5
- **Memory window**: number input 10-200, default 50
- **Typing speed**: toggle Realistic/Instant (se Instant: niente delay, typing indicator breve fisso)

### Persistenza impostazioni

- Tabella `settings` (key-value) via Drizzle per: handle, maxTurns, memoryWindow, typingSpeed (+ `locale` nel cookie). API `GET/PATCH /api/settings`. Lingua e chiave restano le eccezioni: cookie e localStorage.

## Note

- L'orchestratore (task 05) legge queste settings a ogni giro: modifiche efficaci subito, senza restart.
- Form con react-hook-form + zod resolver (riusa lo schema del task 04).

## Criteri di accettazione

- [ ] Creo un agente custom dalla rubrica, lo apro in direct, ci chiacchiero
- [ ] Edit di Salomone (loquacità → 100) si riflette nel comportamento di gruppo
- [ ] Delete + Restore defaults riporta i 5 originali
- [ ] Switch lingua cambia tutta la UI senza logout/reload manuale
- [ ] Chiave salvata in localStorage sblocca il composer (banner sparisce)
