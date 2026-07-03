# 💰 Finance Tracker

A simple, private personal finance tracker that runs entirely in your browser. Enter your income and expenses, group your spending by category, and see exactly where your money goes — and where you could save more.

## Features

- **Add income & expenses** — amount, category, date, and an optional note
- **Group spending by category** — Groceries, Rent, Eating out, Subscriptions, and more
- **Dashboard** — total income, expenses, current balance, and your savings rate at a glance
- **Charts** — spending broken down by category, plus a month-by-month income vs expenses view
- **Insights** — your biggest spending areas with practical tips on where to cut back
- **Period filters** — view this month, last month, the last 3 months, this year, or all time
- **Search** — quickly find transactions by note or category
- **Backup & restore** — export your data to a JSON file and import it back later
- **Private by design** — all data is stored locally in your browser (`localStorage`). Nothing is uploaded anywhere.

## How to use it

Just open `index.html` in any modern web browser — no installation, no server, no accounts.

- **Double-click** `index.html`, **or**
- Serve the folder locally if you prefer:
  ```bash
  python3 -m http.server 8000
  # then visit http://localhost:8000
  ```

The first time you open it, a few sample transactions are added so the dashboard isn't blank. Delete them once you start adding your own.

## Tips for saving money with it

1. Add transactions as they happen (or a batch each week).
2. Check the **Insights** tab — it ranks your biggest spending categories and suggests where to trim.
3. Watch your **savings rate** on the Dashboard. Aim for 20%+; the app colours it green when you're on track.
4. Use the **Export** button regularly to keep a backup of your data.

## Project structure

```
Finance-Tracker/
├── index.html      # Page structure
├── css/styles.css  # Styling (dark theme)
├── js/app.js       # All app logic (no dependencies)
└── README.md
```

Built with plain HTML, CSS, and JavaScript — no frameworks or build step required.
