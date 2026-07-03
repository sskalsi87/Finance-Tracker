/* ============================================================
   app.js — UI wiring, dashboard, chart and insights
   ============================================================ */

(() => {
  'use strict';

  // Fixed categorical palette slots (match CSS --s1..--s8). Assigned to
  // categories by spending rank so colour follows the entity within a view.
  const SERIES = ['--s1', '--s2', '--s3', '--s4', '--s5', '--s6', '--s7', '--s8'];

  // ---- element refs ----
  const $ = (sel) => document.querySelector(sel);
  const els = {
    form: $('#txForm'),
    amount: $('#amount'),
    category: $('#category'),
    date: $('#date'),
    note: $('#note'),
    submitBtn: $('#submitBtn'),
    categoryList: $('#categoryList'),
    currencySym: $('#currencySym'),
    segBtns: document.querySelectorAll('.seg__btn'),
    period: $('#periodSelect'),
    listFilter: $('#listFilter'),
    txList: $('#txList'),
    listEmpty: $('#listEmpty'),
    kpiIncome: $('#kpiIncome'),
    kpiExpense: $('#kpiExpense'),
    kpiNet: $('#kpiNet'),
    kpiRate: $('#kpiRate'),
    rateMeter: $('#rateMeter'),
    chart: $('#catChart'),
    chartEmpty: $('#chartEmpty'),
    chartSub: $('#chartSub'),
    insights: $('#insights'),
    themeToggle: $('#themeToggle'),
    exportBtn: $('#exportBtn'),
    backupBtn: $('#backupBtn'),
    importBtn: $('#importBtn'),
    importFile: $('#importFile'),
    clearBtn: $('#clearBtn'),
  };

  let currentType = 'expense';

  // ---- helpers ----
  const money = (n) => {
    const sym = Store.currencySymbol();
    const sign = n < 0 ? '-' : '';
    return `${sign}${sym}${Math.abs(n).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const monthKey = (dateStr) => dateStr.slice(0, 7); // YYYY-MM
  const todayISO = () => new Date().toISOString().slice(0, 10);

  const monthLabel = (key) => {
    if (key === 'all') return 'All time';
    const [y, m] = key.split('-');
    return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  };

  // ---- period handling ----
  function buildPeriodOptions() {
    const keys = new Set(Store.all().map((t) => monthKey(t.date)));
    keys.add(monthKey(todayISO())); // always offer current month
    const sorted = [...keys].sort().reverse();
    const prev = els.period.value;

    els.period.innerHTML =
      '<option value="all">All time</option>' +
      sorted.map((k) => `<option value="${k}">${monthLabel(k)}</option>`).join('');

    // keep selection if still valid, else default to newest month
    if (prev && [...els.period.options].some((o) => o.value === prev)) {
      els.period.value = prev;
    } else {
      els.period.value = sorted[0] || 'all';
    }
  }

  function transactionsForPeriod() {
    const p = els.period.value;
    const all = Store.all();
    return p === 'all' ? all : all.filter((t) => monthKey(t.date) === p);
  }

  // ---- category form suggestions ----
  function refreshCategoryList() {
    const used = new Set(Store.all().filter((t) => t.type === currentType).map((t) => t.category));
    const suggested = Store.suggestedCategories(currentType);
    const options = [...new Set([...used, ...suggested])];
    els.categoryList.innerHTML = options.map((c) => `<option value="${escapeAttr(c)}"></option>`).join('');
  }

  function setType(type) {
    currentType = type;
    els.segBtns.forEach((b) => {
      const active = b.dataset.type === type;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', String(active));
    });
    els.submitBtn.textContent = type === 'income' ? 'Add income' : 'Add expense';
    refreshCategoryList();
  }

  // ---- rendering: transaction list ----
  function renderList() {
    const filter = els.listFilter.value;
    let txs = transactionsForPeriod();
    if (filter !== 'all') txs = txs.filter((t) => t.type === filter);

    els.txList.innerHTML = '';
    els.listEmpty.hidden = txs.length > 0;

    for (const t of txs) {
      const li = document.createElement('li');
      li.className = 'tx-item';
      const isIncome = t.type === 'income';
      const dateLabel = new Date(t.date + 'T00:00:00').toLocaleDateString(undefined, {
        day: 'numeric', month: 'short',
      });
      li.innerHTML = `
        <span class="tx-dot" aria-hidden="true">${isIncome ? '↑' : '↓'}</span>
        <span class="tx-main">
          <span class="tx-cat">${escapeHtml(t.category)}</span>
          <span class="tx-meta">${dateLabel}${t.note ? ' · ' + escapeHtml(t.note) : ''}</span>
        </span>
        <span class="tx-amt ${isIncome ? 'tx-amt--pos' : 'tx-amt--neg'}">
          ${isIncome ? '+' : '−'}${money(t.amount).replace('-', '')}
        </span>
        <button class="tx-del" title="Delete" aria-label="Delete transaction">✕</button>`;
      li.querySelector('.tx-del').addEventListener('click', () => {
        Store.remove(t.id);
        renderAll();
      });
      els.txList.appendChild(li);
    }
  }

  // ---- rendering: KPIs ----
  function renderKPIs(txs) {
    const income = sum(txs.filter((t) => t.type === 'income'));
    const expense = sum(txs.filter((t) => t.type === 'expense'));
    const net = income - expense;
    const rate = income > 0 ? (net / income) * 100 : 0;

    els.kpiIncome.textContent = money(income);
    els.kpiExpense.textContent = money(expense);
    els.kpiNet.textContent = money(net);
    els.kpiNet.className = 'tile__value ' + (net >= 0 ? 'tile__value--pos' : 'tile__value--neg');

    els.kpiRate.textContent = income > 0 ? `${Math.round(rate)}%` : '—';
    const meterPct = Math.max(0, Math.min(100, rate));
    els.rateMeter.style.width = meterPct + '%';
    els.rateMeter.style.background = net >= 0 ? 'var(--pos)' : 'var(--neg)';
  }

  // ---- rendering: category chart ----
  function renderChart(txs) {
    const expenses = txs.filter((t) => t.type === 'expense');
    const byCat = groupSum(expenses);
    const total = expenses.reduce((s, t) => s + t.amount, 0);

    els.chartEmpty.hidden = byCat.length > 0;
    els.chart.hidden = byCat.length === 0;
    els.chartSub.textContent = byCat.length ? `${money(total)} across ${byCat.length} categories` : '';

    const max = byCat.length ? byCat[0].total : 0;
    els.chart.innerHTML = byCat
      .map((c, i) => {
        const color = `var(${SERIES[i % SERIES.length]})`;
        const widthPct = max ? (c.total / max) * 100 : 0;
        const share = total ? Math.round((c.total / total) * 100) : 0;
        return `
        <div class="bar-row">
          <span class="bar-head">
            <span class="bar-swatch" style="background:${color}"></span>
            <span class="bar-name">${escapeHtml(c.category)}</span>
          </span>
          <span class="bar-val">${money(c.total)}</span>
          <span class="bar-track"><span class="bar-fill" style="width:${widthPct}%;background:${color}"></span></span>
          <span class="bar-pct">${share}% of spending</span>
        </div>`;
      })
      .join('');
  }

  // ---- rendering: insights ----
  function renderInsights(txs) {
    const items = [];
    const expenses = txs.filter((t) => t.type === 'expense');
    const income = sum(txs.filter((t) => t.type === 'income'));
    const spent = sum(expenses);
    const net = income - spent;
    const byCat = groupSum(expenses);

    if (!expenses.length && !income) {
      items.push(['👋', 'Add your income and a few expenses to see where you can save.']);
    } else {
      // 1. Net position
      if (income > 0 && net >= 0) {
        items.push(['✅', `You saved <strong>${money(net)}</strong> this period — a ${Math.round((net / income) * 100)}% savings rate. Keep it up.`]);
      } else if (income > 0 && net < 0) {
        items.push(['⚠️', `You spent <strong>${money(-net)}</strong> more than you earned. Trimming the categories below would close the gap.`]);
      }

      // 2. Biggest category
      if (byCat.length) {
        const top = byCat[0];
        const share = spent ? Math.round((top.total / spent) * 100) : 0;
        items.push(['🎯', `<strong>${escapeHtml(top.category)}</strong> is your largest expense at <strong>${money(top.total)}</strong> (${share}% of spending). A 10% cut here saves <strong>${money(top.total * 0.1)}</strong>.`]);
      }

      // 3. Small recurring leaks (many small transactions in one category)
      const leaks = byCat
        .map((c) => ({ ...c, count: expenses.filter((t) => t.category === c.category).length }))
        .filter((c) => c.count >= 3 && c.total / c.count < spent * 0.05)
        .sort((a, b) => b.total - a.total)[0];
      if (leaks) {
        items.push(['💧', `<strong>${leaks.count}</strong> small purchases in <strong>${escapeHtml(leaks.category)}</strong> added up to <strong>${money(leaks.total)}</strong>. Small, frequent buys are the easiest to cut.`]);
      }

      // 4. Discretionary spend
      const DISCRETIONARY = ['dining out', 'entertainment', 'shopping', 'subscriptions'];
      const disc = byCat.filter((c) => DISCRETIONARY.includes(c.category.toLowerCase()));
      const discTotal = disc.reduce((s, c) => s + c.total, 0);
      if (discTotal > 0 && spent > 0) {
        items.push(['🎈', `<strong>${money(discTotal)}</strong> (${Math.round((discTotal / spent) * 100)}%) went to discretionary categories like dining, shopping and subscriptions — the flexible part of your budget.`]);
      }
    }

    els.insights.innerHTML = items
      .map(([icon, text]) => `<li class="insight"><span class="insight__icon" aria-hidden="true">${icon}</span><span>${text}</span></li>`)
      .join('');
  }

  // ---- master render ----
  function renderAll() {
    buildPeriodOptions();
    const txs = transactionsForPeriod();
    renderList();
    renderKPIs(txs);
    renderChart(txs);
    renderInsights(txs);
  }

  // ---- aggregation utils ----
  function sum(txs) { return txs.reduce((s, t) => s + t.amount, 0); }
  function groupSum(txs) {
    const map = new Map();
    for (const t of txs) map.set(t.category, (map.get(t.category) || 0) + t.amount);
    return [...map.entries()]
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total);
  }

  // ---- escaping ----
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function escapeAttr(s) { return escapeHtml(s); }

  // ---- theme ----
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    Store.setSetting('theme', theme);
  }

  // ---- export / import ----
  function exportData() {
    const rows = [['type', 'amount', 'category', 'date', 'note']];
    for (const t of Store.all()) rows.push([t.type, t.amount, t.category, t.date, t.note]);
    const csv = rows
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    download(csv, 'finance-tracker.csv', 'text/csv');
  }

  // Full JSON backup — round-trips with Restore (Import).
  function backupData() {
    const stamp = todayISO();
    download(Store.export(), `finance-tracker-backup-${stamp}.json`, 'application/json');
  }

  function download(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function importData(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        const txs = data.transactions || data;
        if (!Array.isArray(txs)) throw new Error('No transactions array found');
        const cleaned = txs
          .filter((t) => t && t.amount != null && t.date)
          .map((t) => ({
            id: t.id || (Date.now().toString(36) + Math.random().toString(36).slice(2, 7)),
            type: t.type === 'income' ? 'income' : 'expense',
            amount: Math.abs(Number(t.amount)) || 0,
            category: (t.category || 'Other').toString(),
            date: t.date,
            note: (t.note || '').toString(),
            created: t.created || Date.now(),
          }));
        Store.replaceAll(cleaned);
        renderAll();
        alert(`Imported ${cleaned.length} transactions.`);
      } catch (e) {
        alert('Could not import that file — expected a JSON export from this app.');
      }
    };
    reader.readAsText(file);
  }

  // ---- events ----
  function bind() {
    els.segBtns.forEach((b) => b.addEventListener('click', () => setType(b.dataset.type)));

    els.form.addEventListener('submit', (e) => {
      e.preventDefault();
      const amount = parseFloat(els.amount.value);
      if (!(amount > 0)) { els.amount.focus(); return; }
      Store.add({
        type: currentType,
        amount,
        category: els.category.value,
        date: els.date.value || todayISO(),
        note: els.note.value,
      });
      // reset but keep type + date for fast repeated entry
      els.amount.value = '';
      els.category.value = '';
      els.note.value = '';
      els.amount.focus();
      // ensure the newly-added month is the selected period
      els.period.value = monthKey(els.date.value || todayISO());
      renderAll();
    });

    els.period.addEventListener('change', renderAll);
    els.listFilter.addEventListener('change', renderList);

    els.themeToggle.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
    });

    els.exportBtn.addEventListener('click', exportData);
    els.backupBtn.addEventListener('click', backupData);
    els.importBtn.addEventListener('click', () => els.importFile.click());
    els.importFile.addEventListener('change', (e) => {
      if (e.target.files[0]) importData(e.target.files[0]);
      e.target.value = '';
    });
    els.clearBtn.addEventListener('click', () => {
      if (confirm('Delete ALL transactions? This cannot be undone.')) {
        Store.clearAll();
        renderAll();
      }
    });
  }

  // ---- init ----
  function init() {
    applyTheme(Store.settings().theme || 'light');
    els.currencySym.textContent = Store.currencySymbol();
    els.date.value = todayISO();
    setType('expense');
    bind();
    renderAll();
  }

  init();
})();
