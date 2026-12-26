# Nutrition Tracker

A Next.js nutrition and food-logging application with food search, barcode scanning, daily nutrition summaries, and configurable nutrition goals.

## Features

- Search for foods and add them to a daily food log.
- Scan product barcodes and look up matching foods.
- Review daily calories, protein, carbohydrates, and fat.
- Adjust serving sizes and recalculate nutrition values.
- Configure nutrition goals and unit preferences.
- Navigate between dates to review daily logs.
- Switch between light and dark themes.

## Requirements

- Node.js compatible with the installed Next.js version
- npm

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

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
| `npm test` | Run the Jest test suite |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:coverage` | Run tests with coverage |

## Application structure

- `app/page.js` — main nutrition-tracking experience
- `lib/nutritional-calculator/components/` — food search, barcode scanner, food log, daily summary, and preference dialogs
- `lib/nutritional-calculator/services/` — nutrition calculations, food lookup, and storage services
- `lib/nutritional-calculator/contexts/` — theme context

## Data and privacy

Review the storage and food-database service implementations before deploying or entering personal information. Configure any external service credentials through local environment files and keep those files out of version control. Never commit API keys, passwords, or personal data.

## Project status

This README describes the current application structure and scripts. Some integrations may require additional local or external service configuration.
