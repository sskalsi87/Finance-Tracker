# 💰 Finance Tracker

A private, offline-first personal finance tracker. Log your income and expenses,
see where your money goes, and get concrete suggestions on where to cut back and
save more.

No accounts, no servers, no build step. Everything runs in your browser and your
data is stored **locally on your device** — nothing is ever uploaded.

## Features

- **Log income & expenses** — amount, category, date and an optional note.
- **Dashboard KPIs** — income, expenses, net saved and your **savings rate** at a
  glance, filtered by month or across all time.
- **Group spending by category** — a ranked "where your money goes" chart showing
  each category's share of your spending.
- **Ways to save** — automatic insights that flag your biggest expense, spot
  small recurring "leaks", and total up discretionary spending.
- **Light & dark themes.**
- **Export & import** — download your transactions as CSV, or back up / restore
  the full data set as JSON.

## Getting started

Just open `index.html` in any modern browser:

```bash
# from the project folder
open index.html          # macOS
xdg-open index.html      # Linux
start index.html         # Windows
```

Or serve it locally (recommended so the browser treats it as a normal page):

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## How it works

1. Pick **Expense** or **Income**, enter an amount, choose a category (type your
   own or pick a suggestion) and a date, then hit **Add**.
2. Use the **Period** dropdown in the header to view a single month or *All time*.
3. Watch the KPIs, category chart and "Ways to save" panel update instantly.
4. Delete any transaction by hovering it and clicking ✕.
5. Use **Export** (CSV) in the Transactions panel for spreadsheets, or **Backup**
   / **Restore** (JSON) in the footer to move your full data set between
   browsers/devices.

## Your data & privacy

All transactions live in your browser's `localStorage` under the key
`financeTracker.v1`. Clearing your browser data — or clicking **Clear all** — will
remove it. Because nothing leaves your device, use **Backup/Restore** if you want a
backup or to sync between machines.

## Project structure

```
index.html        # markup + layout
css/styles.css    # theming (light/dark) and all styling
js/storage.js     # localStorage persistence + settings
js/app.js         # UI wiring, dashboard, chart and insights
```

## Tech

Plain HTML, CSS and vanilla JavaScript — zero dependencies. The category chart is
built with styled HTML elements (no charting library), and the colour palette is
a colourblind-safe, contrast-checked categorical set that works in both themes.
