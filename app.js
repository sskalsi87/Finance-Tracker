/* Finance Tracker — vanilla JS, localStorage persistence
 * Data model:
 *   category: { id, name, color, budget }   budget = monthly limit (0 = none)
 *   tx:       { id, type, amount, categoryId, date (YYYY-MM-DD), note }
 */

'use strict';

const STORE_KEY = 'finance-tracker-v1';
const CURRENCY = '£';

const SWATCHES = [
  '#ff6b8a', '#6c8cff', '#38d39f', '#f4b740', '#b98cff',
  '#4dd0e1', '#ff9f5a', '#8ce07a', '#ff7ac6', '#5a9bff',
];

const DEFAULT_CATEGORIES = [
  { name: 'Salary', color: '#38d39f', budget: 0 },
  { name: 'Groceries', color: '#ff6b8a', budget: 0 },
  { name: 'Rent / Mortgage', color: '#6c8cff', budget: 0 },
  { name: 'Utilities', color: '#f4b740', budget: 0 },
  { name: 'Transport', color: '#4dd0e1', budget: 0 },
  { name: 'Eating out', color: '#ff9f5a', budget: 0 },
  { name: 'Subscriptions', color: '#b98cff', budget: 0 },
  { name: 'Shopping', color: '#ff7ac6', budget: 0 },
  { name: 'Health', color: '#8ce07a', budget: 0 },
  { name: 'Other', color: '#5a9bff', budget: 0 },
];

const CATEGORY_ICONS = {
  salary: '💷', groceries: '🛒', 'rent / mortgage': '🏠', utilities: '💡',
  transport: '🚌', 'eating out': '🍽️', subscriptions: '📺', shopping: '🛍️',
  health: '💊', other: '📦',
};

/* ---------- State ---------- */
let state = { categories: [], transactions: [] };
let currentView = 'dashboard';
let currentMonth = 'all'; // 'all' or 'YYYY-MM'
let selectedSwatch = SWATCHES[0];

/* ---------- Utilities ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function fmt(n) {
  return CURRENCY + Math.abs(n).toLocaleString('en-GB', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
}

function monthKey(dateStr) { return dateStr.slice(0, 7); } // YYYY-MM

function monthLabel(key) {
  const [y, m] = key.split('-');
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function catById(id) { return state.categories.find(c => c.id === id); }

function iconFor(cat) {
  if (!cat) return '📦';
  return CATEGORY_ICONS[cat.name.toLowerCase()] || '📦';
}

/* ---------- Persistence ---------- */
function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      state = JSON.parse(raw);
      if (!state.categories) state.categories = [];
      if (!state.transactions) state.transactions = [];
      return;
    }
  } catch (e) { console.warn('Load failed', e); }
  // Seed defaults on first run
  state.categories = DEFAULT_CATEGORIES.map(c => ({ id: uid(), ...c }));
  state.transactions = [];
  save();
}

function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
  catch (e) { console.warn('Save failed', e); }
}

/* ---------- Filtering ---------- */
function filteredTx() {
  if (currentMonth === 'all') return state.transactions;
  return state.transactions.filter(t => monthKey(t.date) === currentMonth);
}

function totalsFor(txs) {
  let income = 0, expense = 0;
  for (const t of txs) {
    if (t.type === 'income') income += t.amount;
    else expense += t.amount;
  }
  return { income, expense, net: income - expense };
}

/* ---------- Rendering: month filter ---------- */
function renderMonthFilter() {
  const sel = $('#monthFilter');
  const months = [...new Set(state.transactions.map(t => monthKey(t.date)))].sort().reverse();
  const opts = ['<option value="all">All time</option>'];
  for (const m of months) opts.push(`<option value="${m}">${monthLabel(m)}</option>`);
  sel.innerHTML = opts.join('');
  if (currentMonth !== 'all' && !months.includes(currentMonth)) currentMonth = 'all';
  sel.value = currentMonth;
}

/* ---------- Rendering: dashboard ---------- */
function renderDashboard() {
  const txs = filteredTx();
  const { income, expense, net } = totalsFor(txs);
  const rate = income > 0 ? Math.round((net / income) * 100) : 0;

  $('#statIncome').textContent = fmt(income);
  $('#statExpense').textContent = fmt(expense);
  $('#statNet').textContent = (net < 0 ? '-' : '') + fmt(net);
  $('#statNet').style.color = net < 0 ? 'var(--expense)' : 'var(--text)';
  $('#statRate').textContent = rate + '%';

  const periodLabel = currentMonth === 'all' ? 'all time' : monthLabel(currentMonth);
  $('#statIncomeMeta').textContent = periodLabel;
  $('#statExpenseMeta').textContent = periodLabel;
  $('#statNetMeta').textContent = net >= 0 ? 'income − expenses' : 'overspending';
  $('#statRateMeta').textContent = rate >= 20 ? 'great — keep it up' : 'aim for 20%+';

  renderDonut(txs);
  renderTrend();
  renderRecent();
}

function spendByCategory(txs) {
  const map = new Map();
  for (const t of txs) {
    if (t.type !== 'expense') continue;
    map.set(t.categoryId, (map.get(t.categoryId) || 0) + t.amount);
  }
  return [...map.entries()]
    .map(([id, amount]) => ({ cat: catById(id), amount }))
    .filter(x => x.cat)
    .sort((a, b) => b.amount - a.amount);
}

function renderDonut(txs) {
  const svg = $('#donut');
  const legend = $('#donutLegend');
  const data = spendByCategory(txs);
  const total = data.reduce((s, d) => s + d.amount, 0);
  $('#donutTotal').textContent = fmt(total);

  if (total === 0) {
    svg.innerHTML = `<circle cx="100" cy="100" r="70" fill="none" stroke="var(--surface-2)" stroke-width="26" />`;
    legend.innerHTML = `<div class="empty" style="padding:14px"><div class="empty-title">No spending yet</div></div>`;
    return;
  }

  const R = 70, C = 2 * Math.PI * R;
  let offset = 0;
  const segs = data.map(d => {
    const frac = d.amount / total;
    const len = frac * C;
    const seg = `<circle cx="100" cy="100" r="${R}" fill="none"
      stroke="${d.cat.color}" stroke-width="26"
      stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-offset}"
      transform="rotate(-90 100 100)" />`;
    offset += len;
    return seg;
  }).join('');
  svg.innerHTML = segs;

  legend.innerHTML = data.map(d => {
    const pct = Math.round((d.amount / total) * 100);
    return `<div class="legend-item">
      <span class="legend-dot" style="background:${d.cat.color}"></span>
      <span class="legend-name">${escapeHtml(d.cat.name)}</span>
      <span class="legend-val">${fmt(d.amount)}</span>
      <span class="legend-pct">${pct}%</span>
    </div>`;
  }).join('');
}

function renderTrend() {
  const wrap = $('#trendBars');
  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  const perMonth = months.map(m => {
    const txs = state.transactions.filter(t => monthKey(t.date) === m);
    return { m, ...totalsFor(txs) };
  });
  const max = Math.max(1, ...perMonth.map(p => Math.max(p.income, p.expense)));

  wrap.innerHTML = perMonth.map(p => {
    const ih = Math.round((p.income / max) * 100);
    const eh = Math.round((p.expense / max) * 100);
    const label = new Date(p.m + '-01').toLocaleDateString('en-GB', { month: 'short' });
    return `<div class="bar-group">
      <div class="bar-pair">
        <div class="bar bar-income" style="height:${ih}%" title="Income ${fmt(p.income)}"></div>
        <div class="bar bar-expense" style="height:${eh}%" title="Expenses ${fmt(p.expense)}"></div>
      </div>
      <div class="bar-label">${label}</div>
    </div>`;
  }).join('');
}

function renderRecent() {
  const list = $('#recentList');
  const txs = [...filteredTx()].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 6);
  list.innerHTML = txs.length ? txs.map(txRowHtml).join('') : emptyHtml('🧾', 'No transactions yet', 'Add your first one to get started.');
  bindTxRows(list);
}

/* ---------- Rendering: transactions ---------- */
function renderTransactions() {
  const list = $('#txList');
  const q = $('#txSearch').value.trim().toLowerCase();
  const typeF = $('#txTypeFilter').value;
  const catF = $('#txCatFilter').value;

  let txs = [...filteredTx()].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  if (typeF !== 'all') txs = txs.filter(t => t.type === typeF);
  if (catF !== 'all') txs = txs.filter(t => t.categoryId === catF);
  if (q) txs = txs.filter(t => {
    const cat = catById(t.categoryId);
    return (cat && cat.name.toLowerCase().includes(q)) || (t.note && t.note.toLowerCase().includes(q));
  });

  list.innerHTML = txs.length ? txs.map(txRowHtml).join('') : emptyHtml('🔍', 'No matches', 'Try adjusting your filters.');
  bindTxRows(list);
}

function txRowHtml(t) {
  const cat = catById(t.categoryId);
  const color = cat ? cat.color : '#5a9bff';
  const sign = t.type === 'income' ? '+' : '−';
  const date = new Date(t.date + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return `<div class="tx-row" data-id="${t.id}">
    <div class="tx-icon" style="background:${color}22;color:${color}">${iconFor(cat)}</div>
    <div class="tx-main">
      <div class="tx-cat">${escapeHtml(cat ? cat.name : 'Uncategorised')}</div>
      ${t.note ? `<div class="tx-note">${escapeHtml(t.note)}</div>` : ''}
    </div>
    <div class="tx-date">${date}</div>
    <div class="tx-amount ${t.type}">${sign}${fmt(t.amount)}</div>
  </div>`;
}

function bindTxRows(root) {
  $$('.tx-row', root).forEach(row => {
    row.addEventListener('click', () => openTxModal(row.dataset.id));
  });
}

/* ---------- Rendering: categories ---------- */
function renderCategories() {
  const list = $('#catList');
  // Spend per category for the selected period, expenses only
  const txs = filteredTx();
  const spend = new Map();
  for (const t of txs) {
    if (t.type === 'expense') spend.set(t.categoryId, (spend.get(t.categoryId) || 0) + t.amount);
  }

  if (!state.categories.length) {
    list.innerHTML = emptyHtml('🗂️', 'No categories', 'Add one to organise your spending.');
    return;
  }

  list.innerHTML = state.categories.map(c => {
    const spent = spend.get(c.id) || 0;
    let budgetBlock = `<div class="cat-meta">Spent ${fmt(spent)}${c.budget ? '' : ' · no budget set'}</div>`;
    if (c.budget > 0) {
      const pct = Math.min(100, Math.round((spent / c.budget) * 100));
      const over = spent > c.budget;
      const fillColor = over ? 'var(--expense)' : pct > 80 ? 'var(--net)' : c.color;
      budgetBlock = `
        <div class="cat-budget-bar"><div class="cat-budget-fill" style="width:${pct}%;background:${fillColor}"></div></div>
        <div class="cat-meta">${fmt(spent)} of ${fmt(c.budget)} ${over ? '· <strong style="color:var(--expense)">over budget</strong>' : `· ${100 - pct}% left`}</div>`;
    }
    return `<div class="cat-row">
      <span class="cat-swatch" style="background:${c.color}"></span>
      <div class="cat-info">
        <div class="cat-name">${escapeHtml(c.name)}</div>
        ${budgetBlock}
      </div>
      <div class="cat-actions">
        <button class="icon-btn" data-edit="${c.id}" aria-label="Edit">✏️</button>
        <button class="icon-btn" data-del="${c.id}" aria-label="Delete">🗑️</button>
      </div>
    </div>`;
  }).join('');

  $$('[data-edit]', list).forEach(b => b.addEventListener('click', () => openCatModal(b.dataset.edit)));
  $$('[data-del]', list).forEach(b => b.addEventListener('click', () => deleteCategory(b.dataset.del)));
}

/* ---------- Rendering: insights ---------- */
function renderInsights() {
  const list = $('#insightsList');
  const txs = filteredTx();
  const { income, expense, net } = totalsFor(txs);
  const periodLabel = currentMonth === 'all' ? 'all time' : monthLabel(currentMonth);
  const insights = [];

  if (!txs.length) {
    list.innerHTML = emptyHtml('💡', 'No insights yet', 'Add some income and expenses and tips will appear here.');
    return;
  }

  // Savings rate
  const rate = income > 0 ? Math.round((net / income) * 100) : 0;
  if (income === 0) {
    insights.push(['📥', 'Add your income', `You've logged expenses but no income for ${periodLabel}. Add your income to see your true savings rate.`]);
  } else if (net < 0) {
    insights.push(['🚨', "You're spending more than you earn", `For ${periodLabel} you spent <strong>${fmt(-net)}</strong> more than you earned. Look at your top categories below for the quickest wins.`]);
  } else if (rate < 20) {
    insights.push(['🎯', 'Push your savings rate higher', `You're keeping <strong>${rate}%</strong> of your income. A common target is 20%+ — trimming your biggest category could get you there.`]);
  } else {
    insights.push(['🌟', 'Strong savings rate', `You kept <strong>${rate}%</strong> of your income (${fmt(net)}) in ${periodLabel}. Nicely done — consider putting it to work in savings or investments.`]);
  }

  // Top spending categories
  const bySpend = spendByCategory(txs);
  if (bySpend.length) {
    const top = bySpend[0];
    const share = expense > 0 ? Math.round((top.amount / expense) * 100) : 0;
    insights.push(['🔎', `Biggest spend: ${escapeHtml(top.cat.name)}`,
      `<strong>${escapeHtml(top.cat.name)}</strong> is your largest expense at <strong>${fmt(top.amount)}</strong> — that's ${share}% of everything you spent. Cutting it by 10% would save <strong>${fmt(top.amount * 0.1)}</strong>.`]);
  }

  // Discretionary spend suggestion
  const discretionary = ['eating out', 'subscriptions', 'shopping'];
  const discTotal = bySpend
    .filter(d => discretionary.includes(d.cat.name.toLowerCase()))
    .reduce((s, d) => s + d.amount, 0);
  if (discTotal > 0) {
    insights.push(['✂️', 'Easy-to-trim spending', `You spent <strong>${fmt(discTotal)}</strong> on eating out, subscriptions and shopping. These are usually the easiest to cut — halving them frees up <strong>${fmt(discTotal / 2)}</strong>.`]);
  }

  // Over-budget categories
  const spendMap = new Map();
  for (const t of txs) if (t.type === 'expense') spendMap.set(t.categoryId, (spendMap.get(t.categoryId) || 0) + t.amount);
  const overBudget = state.categories.filter(c => c.budget > 0 && (spendMap.get(c.id) || 0) > c.budget);
  if (overBudget.length) {
    const names = overBudget.map(c => `<strong>${escapeHtml(c.name)}</strong>`).join(', ');
    insights.push(['⚠️', 'Over budget', `You've gone over budget on ${names}. Review these categories to get back on track.`]);
  } else if (state.categories.some(c => c.budget > 0)) {
    insights.push(['✅', 'All within budget', 'Every category with a budget is on track for this period. Great discipline!']);
  }

  // Subscriptions nudge
  const subs = bySpend.find(d => d.cat.name.toLowerCase() === 'subscriptions');
  if (subs && subs.amount > 0) {
    insights.push(['📺', 'Check your subscriptions', `You're paying <strong>${fmt(subs.amount)}</strong> in subscriptions. Cancel anything you haven't used in the last month — it adds up to <strong>${fmt(subs.amount * 12)}</strong> a year.`]);
  }

  list.innerHTML = insights.map(([icon, title, body]) => `
    <div class="insight">
      <div class="insight-icon">${icon}</div>
      <div>
        <div class="insight-title">${title}</div>
        <div class="insight-body">${body}</div>
      </div>
    </div>`).join('');
}

/* ---------- Shared helpers ---------- */
function emptyHtml(icon, title, sub) {
  return `<div class="empty"><div class="empty-icon">${icon}</div><div class="empty-title">${title}</div><div>${sub}</div></div>`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function populateCategorySelects() {
  const optsHtml = state.categories.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
  $('#txCategory').innerHTML = optsHtml;
  $('#txCatFilter').innerHTML = '<option value="all">All categories</option>' + optsHtml;
}

/* ---------- Master render ---------- */
function renderAll() {
  renderMonthFilter();
  populateCategorySelects();
  renderDashboard();
  renderTransactions();
  renderCategories();
  renderInsights();
}

/* ---------- View switching ---------- */
const VIEW_META = {
  dashboard: ['Dashboard', 'Your money at a glance'],
  transactions: ['Transactions', 'Every penny in and out'],
  categories: ['Categories', 'Group and budget your spending'],
  insights: ['Insights', 'Where you can save more'],
};

function switchView(view) {
  currentView = view;
  $$('.nav-item').forEach(n => n.classList.toggle('is-active', n.dataset.view === view));
  $$('.view').forEach(v => v.classList.toggle('is-active', v.id === `view-${view}`));
  const [title, sub] = VIEW_META[view];
  $('#pageTitle').textContent = title;
  $('#pageSub').textContent = sub;
}

/* ---------- Transaction modal ---------- */
function openTxModal(id) {
  const modal = $('#txModal');
  const form = $('#txForm');
  form.reset();
  populateCategorySelects();

  if (id) {
    const t = state.transactions.find(x => x.id === id);
    if (!t) return;
    $('#txModalTitle').textContent = 'Edit transaction';
    $('#txId').value = t.id;
    form.querySelector(`input[name="txType"][value="${t.type}"]`).checked = true;
    $('#txAmount').value = t.amount;
    $('#txCategory').value = t.categoryId;
    $('#txDate').value = t.date;
    $('#txNote').value = t.note || '';
    $('#txDeleteBtn').hidden = false;
  } else {
    $('#txModalTitle').textContent = 'Add transaction';
    $('#txId').value = '';
    $('#txDate').value = todayStr();
    $('#txDeleteBtn').hidden = true;
  }
  modal.hidden = false;
  $('#txAmount').focus();
}

function closeTxModal() { $('#txModal').hidden = true; }

function saveTx(e) {
  e.preventDefault();
  const id = $('#txId').value;
  const amount = parseFloat($('#txAmount').value);
  if (!(amount > 0)) { toast('Enter an amount greater than 0'); return; }

  const data = {
    type: $('#txForm').querySelector('input[name="txType"]:checked').value,
    amount: Math.round(amount * 100) / 100,
    categoryId: $('#txCategory').value,
    date: $('#txDate').value,
    note: $('#txNote').value.trim(),
  };

  if (id) {
    const t = state.transactions.find(x => x.id === id);
    Object.assign(t, data);
    toast('Transaction updated');
  } else {
    state.transactions.push({ id: uid(), ...data });
    toast('Transaction added');
  }
  save();
  closeTxModal();
  renderAll();
}

function deleteTx() {
  const id = $('#txId').value;
  if (!id) return;
  state.transactions = state.transactions.filter(t => t.id !== id);
  save();
  closeTxModal();
  renderAll();
  toast('Transaction deleted');
}

/* ---------- Category modal ---------- */
function renderSwatches() {
  const wrap = $('#catSwatches');
  wrap.innerHTML = SWATCHES.map(c =>
    `<div class="swatch ${c === selectedSwatch ? 'is-selected' : ''}" style="background:${c};color:${c}" data-color="${c}"></div>`
  ).join('');
  $$('.swatch', wrap).forEach(s => s.addEventListener('click', () => {
    selectedSwatch = s.dataset.color;
    renderSwatches();
  }));
}

function openCatModal(id) {
  const form = $('#catForm');
  form.reset();
  if (id) {
    const c = catById(id);
    if (!c) return;
    $('#catModalTitle').textContent = 'Edit category';
    $('#catId').value = c.id;
    $('#catName').value = c.name;
    $('#catBudget').value = c.budget || '';
    selectedSwatch = c.color;
  } else {
    $('#catModalTitle').textContent = 'New category';
    $('#catId').value = '';
    selectedSwatch = SWATCHES[state.categories.length % SWATCHES.length];
  }
  renderSwatches();
  $('#catModal').hidden = false;
  $('#catName').focus();
}

function closeCatModal() { $('#catModal').hidden = true; }

function saveCat(e) {
  e.preventDefault();
  const id = $('#catId').value;
  const name = $('#catName').value.trim();
  if (!name) return;
  const budget = Math.max(0, parseFloat($('#catBudget').value) || 0);

  if (id) {
    const c = catById(id);
    c.name = name; c.color = selectedSwatch; c.budget = budget;
    toast('Category updated');
  } else {
    state.categories.push({ id: uid(), name, color: selectedSwatch, budget });
    toast('Category added');
  }
  save();
  closeCatModal();
  renderAll();
}

function deleteCategory(id) {
  const cat = catById(id);
  if (!cat) return;
  const used = state.transactions.filter(t => t.categoryId === id).length;
  const msg = used
    ? `Delete "${cat.name}"? ${used} transaction(s) use it and will also be removed.`
    : `Delete "${cat.name}"?`;
  if (!confirm(msg)) return;
  state.categories = state.categories.filter(c => c.id !== id);
  state.transactions = state.transactions.filter(t => t.categoryId !== id);
  save();
  renderAll();
  toast('Category deleted');
}

/* ---------- Export / Import ---------- */
function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `finance-tracker-${todayStr()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  toast('Data exported');
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!Array.isArray(data.categories) || !Array.isArray(data.transactions)) {
        throw new Error('Invalid file');
      }
      if (!confirm('This will replace all your current data. Continue?')) return;
      state = data;
      save();
      renderAll();
      switchView(currentView);
      toast('Data imported');
    } catch (e) {
      toast('Could not read that file');
    }
  };
  reader.readAsText(file);
}

/* ---------- Toast ---------- */
let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2200);
}

/* ---------- Wire up ---------- */
function init() {
  load();

  // Nav
  $$('[data-view]').forEach(el => el.addEventListener('click', () => switchView(el.dataset.view)));

  // Topbar
  $('#addBtn').addEventListener('click', () => openTxModal());
  $('#monthFilter').addEventListener('change', e => {
    currentMonth = e.target.value;
    renderDashboard(); renderTransactions(); renderCategories(); renderInsights();
  });

  // Tx modal
  $('#txForm').addEventListener('submit', saveTx);
  $('#txModalClose').addEventListener('click', closeTxModal);
  $('#txCancelBtn').addEventListener('click', closeTxModal);
  $('#txDeleteBtn').addEventListener('click', deleteTx);
  $('#txModal').addEventListener('click', e => { if (e.target === $('#txModal')) closeTxModal(); });

  // Cat modal
  $('#addCatBtn').addEventListener('click', () => openCatModal());
  $('#catForm').addEventListener('submit', saveCat);
  $('#catModalClose').addEventListener('click', closeCatModal);
  $('#catCancelBtn').addEventListener('click', closeCatModal);
  $('#catModal').addEventListener('click', e => { if (e.target === $('#catModal')) closeCatModal(); });

  // Transaction filters
  ['#txSearch', '#txTypeFilter', '#txCatFilter'].forEach(sel =>
    $(sel).addEventListener('input', renderTransactions));

  // Export / import
  $('#exportBtn').addEventListener('click', exportData);
  $('#importInput').addEventListener('change', e => {
    if (e.target.files[0]) importData(e.target.files[0]);
    e.target.value = '';
  });

  // Esc closes modals
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeTxModal(); closeCatModal(); }
  });

  renderAll();
}

document.addEventListener('DOMContentLoaded', init);
