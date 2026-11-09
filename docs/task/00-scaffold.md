# Task 00 — Scaffold progetto

**Stato:** da_fare

**Dipende da:** niente

**Obiettivo:** progetto Next.js funzionante in `Documents/Sauce/botparty`, con Tailwind e shadcn/ui pronti.

## Deliverable

- `pnpm create next-app@latest . --ts --app --tailwind --eslint --no-src-dir --import-alias "@/*" --use-pnpm --turbopack` (eseguito dentro `botparty/`, la cartella esiste già: docs/ va preservata)
- `pnpm dlx shadcn@latest init` (stile new-york, base color neutral, CSS variables)
- `.env.local.example` con `OPENROUTER_API_KEY=` e nota che la chiave è opzionale (inseribile anche dalla UI)
- `.gitignore`: aggiungere `botparty.db`, `botparty.db-*`, `.env.local`
- Struttura cartelle:
  - `app/` — pagine e API routes
  - `app/api/` — REST + SSE
  - `components/` — UI (shadcn in `components/ui/`)
  - `lib/db/` — client e schema Drizzle
  - `lib/orchestrator/` — motore dei turni
  - `lib/ai/` — OpenRouter, key resolution
  - `messages/` — file i18n (`en.json`, `it.json`)
  - `drizzle/` — migrazioni
- `git init` + primo commit (chiedi conferma all'utente prima di committare)

## Note

- La cartella non è vuota (contiene `docs/`): `create-next-app` potrebbe rifiutarsi; se serve, scaffolda in sottocartella temporanea e sposta, oppure verifica che la versione corrente accetti cartelle non vuote contenenti solo file markdown.
- Script package.json: `dev`, `build`, `start`, `lint`.

## Criteri di accettazione

- [ ] `pnpm dev` avvia senza errori e la home risponde su localhost:3000
- [ ] shadcn/ui configurato (`components.json` presente, `components/ui` creabile)
- [ ] `docs/` intatta dopo lo scaffold
