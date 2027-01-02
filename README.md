# Nourish

Nourish is a local-first nutrition tracker. Search for foods, scan barcodes, log meals, and review daily calories and macros. Food logs, goals, theme, and unit preferences stay in the browser; the app does not use a backend database.

## Features

- Search Open Food Facts and add foods to a daily log
- Scan product barcodes and look up matching foods
- Review daily calories, protein, carbohydrates, and fat
- Adjust serving sizes in the food log and recalculate nutrition
- Configure nutrition goals and unit preferences
- Move between dates to review daily logs
- Switch between light and dark themes

## Requirements

- Node.js 20.9 or later
- npm

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The app is served at `/`.

For access from another device on your local network:

```bash
npm run dev:mobile
```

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

## Application structure

- `app/page.js` — Nourish dashboard at `/`
- `app/api/foods/route.js` — same-origin proxy for Open Food Facts search and barcode lookup
- `lib/nutritional-calculator/components/` — food search, barcode scanner, food log, daily summary, and preference dialogs
- `lib/nutritional-calculator/services/` — nutrition calculations, food lookup, and local storage
- `lib/nutritional-calculator/contexts/` — theme context

## Data and privacy

Food logs, cached foods, nutrition goals, theme, and unit preferences are stored in the browser with `localStorage` and an IndexedDB fallback. No account or remote user database is used.

Food search and barcode lookup go through `/api/foods`, which queries the public Open Food Facts API. Do not commit API keys, passwords, or personal data.

## Project status

This README describes the current application. Some older docs still use the Nutritional Calculator name; the product UI is branded Nourish.
