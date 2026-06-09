# Sweepstakes Command Center

An AI-powered sweepstakes tracking and optimization tool for serious entrants. Discover contests, score them with Claude AI, log entries, and track wins/losses.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/sweepstakes run dev` — run the frontend (port 20689)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Required env: `ANTHROPIC_API_KEY` — Anthropic API key for AI classification

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Frontend: React + Vite + Tailwind v4 + shadcn/ui
- AI: Anthropic Claude (`claude-haiku-4-5`) for contest classification

## Where things live

- `lib/api-spec/openapi.yaml` — API contract (source of truth)
- `lib/db/src/schema/` — Drizzle ORM schema (contests, entries, settings tables)
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/api-server/src/lib/scoring.ts` — Contest scoring logic
- `artifacts/sweepstakes/src/pages/` — React frontend pages
- `lib/api-client-react/src/generated/` — Generated React Query hooks (don't edit)
- `lib/api-zod/src/generated/` — Generated Zod schemas (don't edit)

## Architecture decisions

- Contest scoring is server-side using configurable weights stored in the `settings` table; re-scoring all contests on settings save keeps scores always fresh.
- AI classification uses `claude-haiku-4-5` for speed and cost-efficiency (contest scoring is a simple classification task).
- Discovery currently uses sample contests; replace `sampleContests` array in `artifacts/api-server/src/routes/contests.ts` with real scrapers.
- Dark mode is applied globally (`.dark` class on `<html>`) — the app is intentionally dark-mode-only with a trading terminal aesthetic.
- `endDate` is stored as a Postgres timestamp; string inputs from the API are converted to `Date` objects before insertion.

## Product

- **Dashboard** — system status overview (win rate, value won, pending entries, contest stats, top target)
- **Contests** — filterable contest list with AI scoring, "Mark Entered" and "Discover" actions
- **Tracker** (Entries) — entry log with win/loss outcome tracking
- **Settings** — user region/email, run interval, scoring weight sliders

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Always run `pnpm run typecheck:libs` after changing `lib/*` schemas before checking artifact packages — stale declarations cause TS2305 errors.
- After any OpenAPI spec change, run codegen before using updated types.
- `endDate` must be converted from string → Date before Drizzle insert/update.
- The `dark` CSS class is a Tailwind v4 variant — do NOT use `@apply dark` in CSS. Apply the class to `<html>` in JS instead.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
