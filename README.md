# 💰 Finance Tracker

A simple, private personal finance tracker that runs entirely in your browser.
Log your income and expenses, group them into categories, set budgets, and get
plain-English tips on where you can cut costs and save more.

No sign-up, no server, no accounts — all your data stays on your own device
(saved in the browser's local storage).

## Features

- **Add income & expenses** — amount, category, date and an optional note.
- **Dashboard** — income, expenses, net saved and your savings rate at a glance,
  plus a spending-by-category donut and a 6-month income-vs-expense trend.
- **Categories** — group spending your way, with an optional monthly budget and a
  progress bar that warns you when you're close to (or over) the limit.
- **Insights** — automatic suggestions on your biggest spend, easy-to-trim
  categories, over-budget alerts and how much you'd save by cutting back.
- **Month filter** — view any month or all time.
- **Search & filter** transactions by type, category or text.
- **Export / import** your data as a JSON file for backup or moving devices.

## How to use it

Just open `index.html` in any modern web browser — that's it. Nothing to install.

Optionally, to run it from a local web server:

```bash
# Python
python3 -m http.server 8000
# then visit http://localhost:8000

# or Node
npx serve
```

The app seeds a set of common categories (Salary, Groceries, Rent, etc.) on
first run so you can start logging straight away. Click **＋ Add transaction** to
begin.

## Your data

Everything is stored locally in your browser under the key
`finance-tracker-v1`. Clearing your browser data will erase it, so use
**Export data** now and then to keep a backup. To move to a new device, export
on the old one and **Import data** on the new one.

## Tech

Plain HTML, CSS and JavaScript — no frameworks, no build step, no dependencies.
Charts are hand-drawn SVG so it works completely offline.

## Files

| File | Purpose |
|------|---------|
| `index.html` | Markup and modals |
| `styles.css` | All styling (dark theme, responsive) |
| `app.js` | State, persistence and rendering |
