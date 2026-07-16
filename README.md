# Trading Journal App

A Binghamton University-themed React + TypeScript trading journal built with Vite.

## Features

- Binghamton-branded journal layout with custom PNG assets.
- Add trade entries with date, symbol, direction, prices, size, outcome, and notes.
- Autocomplete and autocorrect support for ticker symbols using a local ticker database.
- Save journal entries in browser local storage.
- Search and filter existing trades.
- View quick performance stats: total trades, win rate, wins/losses, and total P/L.

## Run locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start development server:
   ```bash
   npm run dev
   ```
3. Build for production:
   ```bash
   npm run build
   ```

## Notes

- The app stores trade entries locally in the browser.
- The ticker symbol field suggests actual stock tickers from a local database.
- The Binghamton brand assets are custom PNG files located in `public/`.
