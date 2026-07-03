/* Finance Tracker — a small, dependency-free personal finance app.
 * Data lives in the browser (localStorage). No server, no accounts. */

(function () {
  'use strict';

  const STORAGE_KEY = 'finance-tracker:v1';
  const THEME_KEY = 'finance-tracker:theme';

  // Category definitions. Each has an icon and a stable colour for charts.
  const CATEGORIES = {
    expense: [
      { name: 'Housing',       icon: '🏠', color: '#4f7cff' },
      { name: 'Groceries',     icon: '🛒', color: '#12a35a' },
      { name: 'Transport',     icon: '🚗', color: '#f59e0b' },
      { name: 'Utilities',     icon: '💡', color: '#8b5cf6' },
      { name: 'Dining out',    icon: '🍽️', color: '#ec4899' },
      { name: 'Entertainment', icon: '🎬', color: '#06b6d4' },
      { name: 'Health',        icon: '➕', color: '#ef4444' },
      { name: 'Shopping',      icon: '🛍️', color: '#f97316' },
      { name: 'Subscriptions', icon: '🔁', color: '#a855f7' },
      { name: 'Education',     icon: '📚', color: '#14b8a6' },
      { name: 'Savings',       icon: '🏦', color: '#22c55e' },
      { name: 'Other',         icon: '📦', color: '#94a3b8' },
    ],
    income: [
      { name: 'Salary',      icon: '💼', color: '#12a35a' },
      { name: 'Freelance',   icon: '🧑‍💻', color: '#4f7cff' },
      { name: 'Investments', icon: '📈', color: '#8b5cf6' },
      { name: 'Gifts',       icon: '🎁', color: '#ec4899' },
      { name: 'Other',       icon: '💰', color: '#f59e0b' },
    ],
  };

  // ---- State ----
  let transactions = load();
  let currentType = 'expense';
  let period = 'all';        // 'all' or 'YYYY-MM'
  let search = '';

  // ---- Elements ----
  const $ = (sel) => document.querySelector(sel);
  const el = {
    form: $('#txForm'),
    type: $('#txType'),
    amount: $('#txAmount'),
    category: $('#txCategory'),
    date: $('#txDate'),
    note: $('#txNote'),
    typeBtns: document.querySelectorAll('.type-btn'),
    period: $('#periodSelect'),
    search: $('#searchBox'),
    totalIncome: $('#totalIncome'),
    totalExpense: $('#totalExpense'),
    net: $('#netBalance'),
    savingsRate: $('#savingsRate'),
    breakdown: $('#categoryBreakdown'),
    breakdownTotal: $('#breakdownTotal'),
    trend: $('#trendChart'),
    list: $('#txList'),
    insights: $('#insights'),
    themeToggle: $('#themeToggle'),
    dataMenuBtn: $('#dataMenuBtn'),
    dataMenu: $('#dataMenu'),
    importFile: $('#importFile'),
    toast: $('#toast'),
  };

  // ---- Persistence ----
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const data = JSON.parse(raw);
      return Array.isArray(data) ? data : [];
    } catch (e) {
      console.warn('Could not load saved data:', e);
      return [];
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
    } catch (e) {
      toast('⚠️ Could not save — storage may be full.');
    }
  }

  // ---- Helpers ----
  function fmt(amount) {
    return '$' + Number(amount).toLocaleString(undefined, {
      minimumFractionDigits: 2, maximumFractionDigits: 2,
    });
  }

  function catInfo(type, name) {
    const list = CATEGORIES[type] || [];
    return list.find((c) => c.name === name) || { name, icon: '•', color: '#94a3b8' };
  }

  function monthKey(dateStr) {
    return dateStr.slice(0, 7); // YYYY-MM
  }

  function monthLabel(key) {
    const [y, m] = key.split('-');
    const d = new Date(Number(y), Number(m) - 1, 1);
    return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  // Transactions visible under the current period filter (not search).
  function periodTx() {
    if (period === 'all') return transactions;
    return transactions.filter((t) => monthKey(t.date) === period);
  }

  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { el.toast.hidden = true; }, 2600);
  }

  // ---- Rendering ----
  function renderCategoryOptions() {
    const list = CATEGORIES[currentType];
    el.category.innerHTML = list
      .map((c) => `<option value="${c.name}">${c.icon}  ${c.name}</option>`)
      .join('');
  }

  function renderPeriodOptions() {
    const keys = [...new Set(transactions.map((t) => monthKey(t.date)))].sort().reverse();
    const prev = period;
    const opts = ['<option value="all">All time</option>']
      .concat(keys.map((k) => `<option value="${k}">${monthLabel(k)}</option>`));
    el.period.innerHTML = opts.join('');
    // Keep the current selection if it still exists, else fall back to all-time.
    if (prev !== 'all' && !keys.includes(prev)) period = 'all';
    el.period.value = period;
  }

  function renderSummary() {
    const tx = periodTx();
    const income = tx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = tx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const net = income - expense;

    el.totalIncome.textContent = fmt(income);
    el.totalExpense.textContent = fmt(expense);
    el.net.textContent = fmt(net);
    el.net.style.color = net >= 0 ? 'var(--income)' : 'var(--expense)';

    if (income > 0) {
      const rate = (net / income) * 100;
      el.savingsRate.textContent = rate.toFixed(0) + '%';
      el.savingsRate.style.color = rate >= 0 ? 'var(--income)' : 'var(--expense)';
    } else {
      el.savingsRate.textContent = '—';
      el.savingsRate.style.color = 'var(--text)';
    }
  }

  function renderBreakdown() {
    const tx = periodTx().filter((t) => t.type === 'expense');
    const total = tx.reduce((s, t) => s + t.amount, 0);

    if (total === 0) {
      el.breakdown.innerHTML = '<div class="empty">No expenses yet for this period.<br>Add one on the left to see where your money goes.</div>';
      el.breakdownTotal.textContent = '';
      return;
    }
    el.breakdownTotal.textContent = fmt(total) + ' total';

    const byCat = {};
    tx.forEach((t) => { byCat[t.category] = (byCat[t.category] || 0) + t.amount; });
    const rows = Object.entries(byCat).sort((a, b) => b[1] - a[1]);

    el.breakdown.innerHTML = rows.map(([name, amt]) => {
      const info = catInfo('expense', name);
      const pct = (amt / total) * 100;
      return `
        <div class="bd-row">
          <div class="bd-head">
            <span class="bd-name"><span class="bd-dot" style="background:${info.color}"></span>${info.icon} ${name}</span>
            <span class="bd-values"><b>${fmt(amt)}</b> · ${pct.toFixed(0)}%</span>
          </div>
          <div class="bd-bar"><div class="bd-fill" style="width:${pct}%;background:${info.color}"></div></div>
        </div>`;
    }).join('');
  }

  function renderTrend() {
    // Last 6 months of income vs expense, regardless of the period filter.
    const byMonth = {};
    transactions.forEach((t) => {
      const k = monthKey(t.date);
      if (!byMonth[k]) byMonth[k] = { income: 0, expense: 0 };
      byMonth[k][t.type] += t.amount;
    });
    const keys = Object.keys(byMonth).sort().slice(-6);

    if (keys.length === 0) {
      el.trend.innerHTML = '<div class="empty">Add transactions to see your monthly trend.</div>';
      return;
    }

    const max = Math.max(...keys.map((k) => Math.max(byMonth[k].income, byMonth[k].expense)), 1);
    const cols = keys.map((k) => {
      const m = byMonth[k];
      const ih = Math.max((m.income / max) * 100, m.income > 0 ? 3 : 0);
      const eh = Math.max((m.expense / max) * 100, m.expense > 0 ? 3 : 0);
      return `
        <div class="trend-col">
          <div class="trend-bars">
            <div class="trend-bar income" style="height:${ih}%" title="Income: ${fmt(m.income)}"></div>
            <div class="trend-bar expense" style="height:${eh}%" title="Expenses: ${fmt(m.expense)}"></div>
          </div>
          <span class="trend-label">${monthLabel(k)}</span>
        </div>`;
    }).join('');

    el.trend.innerHTML = cols;
    // Legend is rendered once, appended after the chart container.
    let legend = el.trend.parentElement.querySelector('.trend-legend');
    if (!legend) {
      legend = document.createElement('div');
      legend.className = 'trend-legend';
      legend.innerHTML = '<span><span class="legend-dot income"></span>Income</span>' +
                         '<span><span class="legend-dot expense"></span>Expenses</span>';
      el.trend.after(legend);
    }
  }

  function renderList() {
    let tx = periodTx().slice().sort((a, b) => (b.date + b.id).localeCompare(a.date + a.id));
    if (search) {
      const q = search.toLowerCase();
      tx = tx.filter((t) =>
        t.category.toLowerCase().includes(q) ||
        (t.note && t.note.toLowerCase().includes(q)));
    }

    if (tx.length === 0) {
      el.list.innerHTML = '<div class="empty">No transactions to show.</div>';
      return;
    }

    el.list.innerHTML = tx.map((t) => {
      const info = catInfo(t.type, t.category);
      const sign = t.type === 'income' ? '+' : '−';
      const d = new Date(t.date + 'T00:00:00');
      const dateLabel = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const bg = t.type === 'income' ? 'var(--income-soft)' : 'var(--expense-soft)';
      return `
        <div class="tx-row" data-id="${t.id}">
          <div class="tx-icon" style="background:${bg}">${info.icon}</div>
          <div class="tx-main">
            <div class="tx-cat">${t.category}</div>
            <div class="tx-note">${t.note ? escapeHtml(t.note) : (t.type === 'income' ? 'Income' : 'Expense')}</div>
          </div>
          <div class="tx-amount ${t.type}">${sign}${fmt(t.amount).slice(1)}</div>
          <div class="tx-date">${dateLabel}</div>
          <button class="tx-del" title="Delete" aria-label="Delete transaction">✕</button>
        </div>`;
    }).join('');
  }

  function renderInsights() {
    const tx = periodTx();
    const income = tx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expenses = tx.filter((t) => t.type === 'expense');
    const spent = expenses.reduce((s, t) => s + t.amount, 0);
    const out = [];

    if (tx.length === 0) {
      el.insights.innerHTML = '<div class="insight-empty">Add some income and expenses, and tips on where you can save will show up here.</div>';
      return;
    }

    // Savings rate insight.
    if (income > 0) {
      const net = income - spent;
      const rate = (net / income) * 100;
      if (net < 0) {
        out.push(warn('📉', `You're spending <strong>${fmt(-net)}</strong> more than you earn this period. Time to trim expenses.`));
      } else if (rate < 10) {
        out.push(warn('⚠️', `You're saving only <strong>${rate.toFixed(0)}%</strong> of your income. Aiming for 20% is a common target.`));
      } else if (rate >= 20) {
        out.push(good('🎉', `Great job — you're saving <strong>${rate.toFixed(0)}%</strong> of your income (${fmt(net)}).`));
      } else {
        out.push(good('👍', `You're saving <strong>${rate.toFixed(0)}%</strong> of your income (${fmt(net)}). Push toward 20% if you can.`));
      }
    }

    // Top spending category.
    if (spent > 0) {
      const byCat = {};
      expenses.forEach((t) => { byCat[t.category] = (byCat[t.category] || 0) + t.amount; });
      const [topName, topAmt] = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];
      const pct = (topAmt / spent) * 100;
      const info = catInfo('expense', topName);
      out.push(neutral(info.icon,
        `<strong>${topName}</strong> is your biggest expense: <strong>${fmt(topAmt)}</strong> (${pct.toFixed(0)}% of spending). ` +
        (pct > 40 ? 'That\'s a large share — a good place to look for savings.' : 'Keep an eye on it.')));

      // Discretionary spending hint.
      const discretionary = ['Dining out', 'Entertainment', 'Shopping', 'Subscriptions'];
      const discTotal = discretionary.reduce((s, c) => s + (byCat[c] || 0), 0);
      if (discTotal > 0) {
        const dpct = (discTotal / spent) * 100;
        out.push(neutral('✂️',
          `Discretionary spending (dining, entertainment, shopping, subscriptions) is <strong>${fmt(discTotal)}</strong> — ${dpct.toFixed(0)}% of expenses. ` +
          (dpct > 30 ? 'Cutting this back is the quickest way to save.' : 'Reasonable, but worth reviewing.')));
      }

      // Subscription nudge.
      if (byCat['Subscriptions']) {
        out.push(neutral('🔁', `You spent <strong>${fmt(byCat['Subscriptions'])}</strong> on subscriptions. Cancel any you no longer use.`));
      }
    }

    el.insights.innerHTML = out.join('');
  }

  function good(ico, html) { return `<div class="insight good"><span class="ico">${ico}</span><span>${html}</span></div>`; }
  function warn(ico, html) { return `<div class="insight warn"><span class="ico">${ico}</span><span>${html}</span></div>`; }
  function neutral(ico, html) { return `<div class="insight"><span class="ico">${ico}</span><span>${html}</span></div>`; }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function renderAll() {
    renderPeriodOptions();
    renderSummary();
    renderBreakdown();
    renderTrend();
    renderList();
    renderInsights();
  }

  // ---- Actions ----
  function addTransaction(e) {
    e.preventDefault();
    const amount = parseFloat(el.amount.value);
    if (!(amount > 0)) { toast('Enter an amount greater than 0.'); return; }

    transactions.push({
      id: uid(),
      type: currentType,
      amount: Math.round(amount * 100) / 100,
      category: el.category.value,
      date: el.date.value,
      note: el.note.value.trim(),
    });
    save();

    // If the new item is outside the current period filter, jump to its month
    // so the user actually sees what they just added.
    if (period !== 'all' && monthKey(el.date.value) !== period) {
      period = monthKey(el.date.value);
    }

    el.form.reset();
    el.date.value = today();
    renderCategoryOptions();
    renderAll();
    toast('Added ✓');
    el.amount.focus();
  }

  function deleteTransaction(id) {
    transactions = transactions.filter((t) => t.id !== id);
    save();
    renderAll();
    toast('Deleted');
  }

  function setType(type) {
    currentType = type;
    el.type.value = type;
    el.typeBtns.forEach((b) => {
      const active = b.dataset.type === type;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    renderCategoryOptions();
  }

  function today() {
    const d = new Date();
    const off = d.getTimezoneOffset();
    return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
  }

  // ---- Data import / export ----
  function exportJSON() {
    download('finance-tracker-data.json', JSON.stringify(transactions, null, 2), 'application/json');
    toast('Exported JSON');
  }

  function exportCSV() {
    const header = 'date,type,category,amount,note\n';
    const rows = transactions
      .slice().sort((a, b) => a.date.localeCompare(b.date))
      .map((t) => [t.date, t.type, csv(t.category), t.amount, csv(t.note || '')].join(','))
      .join('\n');
    download('finance-tracker-data.csv', header + rows, 'text/csv');
    toast('Exported CSV');
  }

  function csv(v) {
    v = String(v);
    return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }

  function download(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }

  function importJSON(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!Array.isArray(data)) throw new Error('bad format');
        // Basic validation + normalisation.
        const cleaned = data
          .filter((t) => t && (t.type === 'income' || t.type === 'expense') && t.date && Number(t.amount) > 0)
          .map((t) => ({
            id: t.id || uid(),
            type: t.type,
            amount: Math.round(Number(t.amount) * 100) / 100,
            category: String(t.category || 'Other'),
            date: String(t.date).slice(0, 10),
            note: String(t.note || ''),
          }));
        if (cleaned.length === 0) throw new Error('no valid rows');
        transactions = cleaned;
        save();
        period = 'all';
        renderAll();
        toast(`Imported ${cleaned.length} transactions`);
      } catch (err) {
        toast('⚠️ Could not import that file.');
      }
    };
    reader.readAsText(file);
  }

  function loadSample() {
    if (transactions.length && !confirm('Replace current data with sample data?')) return;
    transactions = buildSample();
    save();
    period = 'all';
    renderAll();
    toast('Loaded sample data');
  }

  function buildSample() {
    const now = new Date();
    const sample = [];
    const add = (monthsAgo, day, type, category, amount, note) => {
      const d = new Date(now.getFullYear(), now.getMonth() - monthsAgo, day);
      sample.push({ id: uid(), type, category, amount,
        date: d.toISOString().slice(0, 10), note: note || '' });
    };
    for (let m = 2; m >= 0; m--) {
      add(m, 1, 'income', 'Salary', 4200, 'Monthly pay');
      add(m, 3, 'expense', 'Housing', 1450, 'Rent');
      add(m, 5, 'expense', 'Groceries', 480 + m * 20, '');
      add(m, 8, 'expense', 'Utilities', 180, 'Electric + water');
      add(m, 10, 'expense', 'Transport', 220, 'Fuel + transit');
      add(m, 12, 'expense', 'Dining out', 260 - m * 15, '');
      add(m, 15, 'expense', 'Subscriptions', 55, 'Streaming + apps');
      add(m, 18, 'expense', 'Entertainment', 120, '');
      add(m, 20, 'expense', 'Shopping', 190, '');
      if (m === 1) add(m, 22, 'income', 'Freelance', 600, 'Side project');
    }
    return sample;
  }

  function clearAll() {
    if (!confirm('Delete ALL transactions? This cannot be undone.')) return;
    transactions = [];
    save();
    period = 'all';
    renderAll();
    toast('All data cleared');
  }

  // ---- Theme ----
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    el.themeToggle.textContent = theme === 'dark' ? '☀️' : '🌙';
    localStorage.setItem(THEME_KEY, theme);
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved) return applyTheme(saved);
    const dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(dark ? 'dark' : 'light');
  }

  // ---- Events ----
  function bind() {
    el.form.addEventListener('submit', addTransaction);

    el.typeBtns.forEach((b) => b.addEventListener('click', () => setType(b.dataset.type)));

    el.period.addEventListener('change', () => { period = el.period.value; renderAll(); });

    el.search.addEventListener('input', () => { search = el.search.value.trim(); renderList(); });

    el.list.addEventListener('click', (e) => {
      const btn = e.target.closest('.tx-del');
      if (!btn) return;
      const row = e.target.closest('.tx-row');
      if (row) deleteTransaction(row.dataset.id);
    });

    el.themeToggle.addEventListener('click', () => {
      const now = document.documentElement.getAttribute('data-theme');
      applyTheme(now === 'dark' ? 'light' : 'dark');
    });

    el.dataMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      el.dataMenu.hidden = !el.dataMenu.hidden;
    });
    document.addEventListener('click', () => { el.dataMenu.hidden = true; });
    el.dataMenu.addEventListener('click', (e) => {
      const action = e.target.dataset.action;
      if (!action) return;
      el.dataMenu.hidden = true;
      if (action === 'export-json') exportJSON();
      else if (action === 'export-csv') exportCSV();
      else if (action === 'import-json') el.importFile.click();
      else if (action === 'load-sample') loadSample();
      else if (action === 'clear-all') clearAll();
    });

    el.importFile.addEventListener('change', (e) => {
      if (e.target.files[0]) importJSON(e.target.files[0]);
      e.target.value = '';
    });
  }

  // ---- Init ----
  function init() {
    initTheme();
    el.date.value = today();
    setType('expense');
    bind();
    renderAll();
  }

  init();
})();
