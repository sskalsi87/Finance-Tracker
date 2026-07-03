# 💰 Finance Tracker

A simple, private personal finance tracker. Enter your income and expenses,
group spending by category, watch your monthly trend, and get plain-language
tips on where you can cut costs and save more.

No sign-up, no server, no dependencies — it's a single web page. Your data
stays in **your browser** (localStorage) and never leaves your device.

## Features

- **Income & expenses** — add transactions with an amount, category, date, and optional note.
- **Grouping by category** — see spending broken down by category with bars and percentages.
- **At-a-glance summary** — total income, total expenses, net savings, and your savings rate for the selected period.
- **Monthly trend** — income vs. expenses over the last six months.
- **Savings insights** — automatic tips: your biggest expense, discretionary-spending share, subscription reminders, and whether you're hitting a healthy savings rate.
- **Period filter** — view all time or drill into a specific month.
- **Search** — filter transactions by note or category.
- **Import / export** — back up or move your data as JSON, or export a spreadsheet-friendly CSV.
- **Light & dark themes** — follows your system preference, toggle any time.
- **Sample data** — load a realistic example to explore the app instantly.

## Getting started

Just open the app — there's nothing to install or build.

1. Open `index.html` in any modern web browser (double-click it, or drag it into a browser window).
2. Add your first transaction, or choose **⋯ → Load sample data** to see it in action.

That's it.

### Optional: run it on a local server

If you'd rather serve it (e.g. to use a nicer URL), any static server works:

```bash
# Python
python3 -m http.server 8000

# or Node
npx serve .
```

Then visit `http://localhost:8000`.

## How your data is stored

All transactions are saved in your browser's `localStorage` under the key
`finance-tracker:v1`. This means:

- Your data is private to your device and browser — nothing is uploaded anywhere.
- Clearing your browser data (or using a different browser/device) starts fresh.
- **Back up regularly** with **⋯ → Export data (JSON)**, and restore with **Import data (JSON)**.

## Project structure

| File | Purpose |
| --- | --- |
| `index.html` | Page layout and structure |
| `styles.css` | Styling and light/dark themes |
| `app.js` | App logic: state, rendering, insights, import/export |

## Tech

Plain HTML, CSS, and vanilla JavaScript. No frameworks, no build step, no
external requests — so it works offline and is easy to read and modify.
