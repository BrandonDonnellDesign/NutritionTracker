# Nourish

Nourish is a local-first nutrition tracker. Search for foods, scan barcodes, log meals, and review daily calories and macros. The app works fully as a guest with browser storage. Optional accounts sync the same data to Neon Postgres.

## Features

- Search Open Food Facts and add foods to a daily log
- Scan product barcodes and look up matching foods
- Review daily calories, protein, carbohydrates, and fat
- Adjust serving sizes in the food log and recalculate nutrition
- Configure nutrition goals and unit preferences
- Move between dates to review daily logs
- Switch between light and dark themes
- Optional email/password accounts with server-side sync

## Requirements

- Node.js 20.9 or later
- npm
- Optional: a free [Neon](https://neon.tech) Postgres project for accounts and sync

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The app is served at `/`. Guest mode needs no environment variables.

For access from another device on your local network:

```bash
npm run dev:mobile
```

## Optional accounts and Neon setup

Accounts stay off until the database and auth secret are configured. CI, lint, typecheck, tests, and production builds succeed without these values.

1. Create a Neon project
   - Sign in at [https://console.neon.tech](https://console.neon.tech)
   - Create a project on the free plan
   - Open **Connect** and copy the connection string
2. Configure environment variables

```bash
cp .env.example .env.local
openssl rand -base64 32
```

Set these values in `.env.local`:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon connection string |
| `BETTER_AUTH_SECRET` | Session signing secret, at least 32 characters |
| `BETTER_AUTH_URL` | App origin, `http://localhost:3000` in development |
| `NEXT_PUBLIC_APP_URL` | Same origin, exposed to the browser |

3. Apply the schema

```bash
npm run db:migrate
```

You can also paste `drizzle/0000_nourish_accounts.sql` into the Neon SQL editor.

4. Restart `npm run dev`, then use **Sign in** in the header.

When a guest signs in, Nourish offers to import local logs, custom foods, goals, and preferences. After that, reads and writes go to the server and a local cache. Conflicts use last-write-wins per entry, custom food, or profile record.

Auth uses self-hosted Better Auth with email and password so the free Neon plan is enough and no paid email provider is required. Neon Managed Better Auth is optional and not required for this setup.

## Development commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run dev:mobile` | Start the development server on all network interfaces |
| `npm run build` | Create a production build |
| `npm start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Generate Next.js types and run the TypeScript checker |
| `npm test` | Run the Jest test suite |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:coverage` | Run tests with coverage |
| `npm run db:migrate` | Apply the Neon schema |

## Application structure

- `app/page.js` — Nourish dashboard at `/`
- `app/api/foods/route.js` — same-origin proxy for Open Food Facts search and barcode lookup
- `app/api/auth/[...all]/route.ts` — Better Auth handler
- `app/api/logs`, `app/api/custom-foods`, `app/api/goals`, `app/api/preferences`, `app/api/sync/import` — authenticated persistence APIs
- `lib/db/` — Drizzle schema and Neon client
- `lib/nutritional-calculator/components/` — food search, barcode scanner, food log, daily summary, and preference dialogs
- `lib/nutritional-calculator/services/` — nutrition calculations, food lookup, local storage, and signed-in sync
- `lib/nutritional-calculator/contexts/` — theme context

## Data and privacy

Guest food logs, cached foods, custom foods, nutrition goals, theme, and unit preferences stay in the browser with `localStorage` and an IndexedDB fallback.

When accounts are configured and a user signs in, those records are stored in Neon Postgres and scoped to that user on the server. Food search and barcode lookup still go through `/api/foods`, which queries the public Open Food Facts API. Do not commit API keys, passwords, or personal data.

## Project status

This README describes the current application. Some older docs still use the Nutritional Calculator name; the product UI is branded Nourish. A later Frontend track will restyle the interface.
