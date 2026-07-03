/* Finance Tracker — vanilla JS, data stored in localStorage */
(function () {
  "use strict";

  const STORAGE_KEY = "finance-tracker.transactions.v1";
  const CURRENCY = "£";

  // Default categories. Each has an emoji + colour for charts, and a tip for the
  // Insights view suggesting where money could be saved.
  const CATEGORIES = {
    income: [
      { name: "Salary", icon: "💼", color: "#34d399" },
      { name: "Freelance", icon: "🧑‍💻", color: "#22c55e" },
      { name: "Interest", icon: "🏦", color: "#10b981" },
      { name: "Gifts", icon: "🎁", color: "#4ade80" },
      { name: "Other income", icon: "➕", color: "#2dd4bf" },
    ],
    expense: [
      { name: "Rent / Mortgage", icon: "🏠", color: "#f87171", tip: "Your largest fixed cost — worth reviewing at renewal, but hard to cut short term." },
      { name: "Groceries", icon: "🛒", color: "#fb923c", tip: "Plan meals and use a list to avoid impulse buys; own-brand items can cut this 20-30%." },
      { name: "Eating out", icon: "🍔", color: "#f59e0b", tip: "One of the easiest to trim — cooking at home even twice more a week adds up fast." },
      { name: "Transport", icon: "🚗", color: "#facc15", tip: "Check for season tickets, car-share, or cheaper fuel to bring this down." },
      { name: "Utilities", icon: "💡", color: "#a3e635", tip: "Compare energy tariffs and cancel unused standing charges." },
      { name: "Subscriptions", icon: "📺", color: "#818cf8", tip: "Audit these — cancel anything you haven't used in the last month." },
      { name: "Shopping", icon: "🛍️", color: "#c084fc", tip: "Try a 24-hour rule before non-essential purchases to reduce impulse spend." },
      { name: "Entertainment", icon: "🎬", color: "#e879f9", tip: "Look for free or discounted alternatives; set a monthly fun budget." },
      { name: "Health", icon: "💊", color: "#f472b6", tip: "Important, but check for generic options and cheaper providers." },
      { name: "Travel", icon: "✈️", color: "#38bdf8", tip: "Book early and set price alerts to save on flights and stays." },
      { name: "Other", icon: "📦", color: "#94a3b8", tip: "Categorise these more precisely to spot hidden savings." },
    ],
  };

  // ---- State ----
  let transactions = load();
  let currentView = "dashboard";
  let editingId = null;

  // ---- DOM refs ----
  const $ = (sel) => document.querySelector(sel);
  const periodFilter = $("#periodFilter");
  const searchBox = $("#searchBox");

  // ---- Persistence ----
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.error("Failed to load data", e);
      return [];
    }
  }
  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  }

  // ---- Helpers ----
  function money(n) {
    return CURRENCY + Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function catMeta(type, name) {
    return (CATEGORIES[type] || []).find((c) => c.name === name) ||
      { name: name, icon: "•", color: "#94a3b8", tip: "" };
  }
  function monthKey(dateStr) {
    return dateStr.slice(0, 7); // YYYY-MM
  }

  // ---- Period filtering ----
  function inPeriod(dateStr, period) {
    if (period === "all") return true;
    const d = new Date(dateStr + "T00:00:00");
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    if (period === "thisMonth") return d.getFullYear() === y && d.getMonth() === m;
    if (period === "lastMonth") {
      const lm = new Date(y, m - 1, 1);
      return d.getFullYear() === lm.getFullYear() && d.getMonth() === lm.getMonth();
    }
    if (period === "last3") {
      const cutoff = new Date(y, m - 2, 1);
      return d >= cutoff;
    }
    if (period === "thisYear") return d.getFullYear() === y;
    return true;
  }
  function filteredTx() {
    const period = periodFilter.value;
    return transactions.filter((t) => inPeriod(t.date, period));
  }

  // ---- Rendering: navigation ----
  function switchView(view) {
    currentView = view;
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.view === view));
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + view));
    render();
  }

  // ---- Rendering: dashboard ----
  function totals(list) {
    let income = 0, expense = 0;
    list.forEach((t) => { if (t.type === "income") income += t.amount; else expense += t.amount; });
    return { income, expense, balance: income - expense };
  }

  function renderDashboard(list) {
    const { income, expense, balance } = totals(list);
    $("#statIncome").textContent = money(income);
    $("#statExpense").textContent = money(expense);
    $("#statBalance").textContent = (balance < 0 ? "-" : "") + money(balance);
    $("#statBalance").style.color = balance < 0 ? "var(--expense)" : "var(--income)";
    const rate = income > 0 ? Math.round((balance / income) * 100) : 0;
    $("#statRate").textContent = rate + "%";
    $("#statRate").style.color = rate < 0 ? "var(--expense)" : rate < 10 ? "var(--warn)" : "var(--income)";

    renderCategoryChart(list);
    renderTrendChart(list);
  }

  function categoryBreakdown(list) {
    const map = {};
    list.filter((t) => t.type === "expense").forEach((t) => {
      map[t.category] = (map[t.category] || 0) + t.amount;
    });
    return Object.entries(map)
      .map(([name, amount]) => ({ name, amount, meta: catMeta("expense", name) }))
      .sort((a, b) => b.amount - a.amount);
  }

  function renderCategoryChart(list) {
    const el = $("#categoryChart");
    const data = categoryBreakdown(list);
    if (!data.length) {
      el.innerHTML = '<p class="empty">No expenses in this period.</p>';
      return;
    }
    const max = data[0].amount;
    el.innerHTML = data.map((d) => {
      const pct = max > 0 ? (d.amount / max) * 100 : 0;
      return `<div class="cat-row">
        <span class="cat-name"><span class="cat-dot" style="background:${d.meta.color}"></span>${d.meta.icon} ${escapeHtml(d.name)}</span>
        <span class="cat-bar-track"><span class="cat-bar-fill" style="width:${pct}%;background:${d.meta.color}"></span></span>
        <span class="cat-amount">${money(d.amount)}</span>
      </div>`;
    }).join("");
  }

  function renderTrendChart(list) {
    const el = $("#trendChart");
    if (!list.length) { el.innerHTML = '<p class="empty">No data for this period.</p>'; return; }
    const byMonth = {};
    list.forEach((t) => {
      const k = monthKey(t.date);
      if (!byMonth[k]) byMonth[k] = { income: 0, expense: 0 };
      byMonth[k][t.type] += t.amount;
    });
    const months = Object.keys(byMonth).sort().slice(-6);
    const max = Math.max(...months.map((m) => Math.max(byMonth[m].income, byMonth[m].expense)), 1);
    const label = (k) => {
      const [y, mo] = k.split("-");
      return new Date(y, mo - 1, 1).toLocaleString(undefined, { month: "short" });
    };
    el.innerHTML = months.map((m) => {
      const d = byMonth[m];
      return `<div class="trend-row">
        <span class="trend-month">${label(m)}</span>
        <span class="trend-bars">
          <span class="trend-bar in" style="width:${(d.income / max) * 100}%" title="Income ${money(d.income)}"></span>
          <span class="trend-bar out" style="width:${(d.expense / max) * 100}%" title="Expenses ${money(d.expense)}"></span>
        </span>
      </div>`;
    }).join("") +
    `<div class="trend-legend">
      <span><span class="legend-dot" style="background:var(--income)"></span>Income</span>
      <span><span class="legend-dot" style="background:var(--expense)"></span>Expenses</span>
    </div>`;
  }

  // ---- Rendering: transactions table ----
  function renderTable(list) {
    const body = $("#txTableBody");
    const term = searchBox.value.trim().toLowerCase();
    let rows = [...list].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    if (term) {
      rows = rows.filter((t) =>
        t.category.toLowerCase().includes(term) || (t.note || "").toLowerCase().includes(term));
    }
    $("#emptyState").hidden = rows.length > 0;
    body.innerHTML = rows.map((t) => {
      const meta = catMeta(t.type, t.category);
      const sign = t.type === "income" ? "+" : "-";
      const cls = t.type === "income" ? "amount-in" : "amount-out";
      return `<tr>
        <td>${formatDate(t.date)}</td>
        <td><span class="pill">${meta.icon} ${escapeHtml(t.category)}</span></td>
        <td>${escapeHtml(t.note || "")}</td>
        <td class="num ${cls}">${sign}${money(t.amount)}</td>
        <td class="num"><span class="row-actions">
          <button class="btn link" data-edit="${t.id}">Edit</button>
          <button class="btn link" data-del="${t.id}">Delete</button>
        </span></td>
      </tr>`;
    }).join("");
  }

  function formatDate(dateStr) {
    return new Date(dateStr + "T00:00:00").toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
  }

  // ---- Rendering: insights ----
  function renderInsights(list) {
    const data = categoryBreakdown(list);
    const { income, expense, balance } = totals(list);
    const el = $("#insightsList");
    if (!data.length) {
      el.innerHTML = '<p class="empty">Add some expenses to see where you can save.</p>';
    } else {
      el.innerHTML = data.slice(0, 6).map((d) => {
        const share = expense > 0 ? Math.round((d.amount / expense) * 100) : 0;
        return `<div class="insight">
          <div class="insight-top">
            <span class="insight-cat">${d.meta.icon} ${escapeHtml(d.name)}</span>
            <span class="insight-amount">${money(d.amount)}</span>
          </div>
          <span class="insight-share">${share}% of your spending</span>
          ${d.meta.tip ? `<span class="insight-tip">💡 ${escapeHtml(d.meta.tip)}</span>` : ""}
        </div>`;
      }).join("");
    }

    const rate = income > 0 ? Math.round((balance / income) * 100) : 0;
    const verdict = balance < 0
      ? `<span class="bad">You spent more than you earned this period.</span>`
      : rate >= 20
        ? `<span class="good">Great — you're saving a healthy share of your income.</span>`
        : rate >= 10
          ? `<span class="good">You're saving, but there's room to push higher.</span>`
          : `<span class="bad">Savings are thin — trimming the top categories above would help.</span>`;

    $("#savingsSummary").innerHTML = `
      <div class="savings-line"><span>Total income</span><strong class="good">${money(income)}</strong></div>
      <div class="savings-line"><span>Total expenses</span><strong class="bad">${money(expense)}</strong></div>
      <div class="savings-line"><span>Net saved</span><strong class="${balance < 0 ? "bad" : "good"}">${balance < 0 ? "-" : ""}${money(balance)}</strong></div>
      <div class="savings-line"><span>Savings rate</span><strong>${rate}%</strong></div>
      <p class="muted" style="margin:12px 0 0">${verdict}</p>`;
  }

  // ---- Main render ----
  function render() {
    const list = filteredTx();
    if (currentView === "dashboard") renderDashboard(list);
    else if (currentView === "transactions") renderTable(list);
    else if (currentView === "insights") renderInsights(list);
  }

  // ---- Form handling ----
  function populateCategorySelect() {
    const type = document.querySelector('input[name="type"]:checked').value;
    const sel = $("#txCategory");
    const current = sel.value;
    sel.innerHTML = CATEGORIES[type].map((c) => `<option value="${c.name}">${c.icon} ${c.name}</option>`).join("");
    if ([...sel.options].some((o) => o.value === current)) sel.value = current;
  }

  function resetForm() {
    editingId = null;
    $("#txForm").reset();
    $("#txId").value = "";
    document.querySelector('input[name="type"][value="expense"]').checked = true;
    $("#txDate").value = new Date().toISOString().slice(0, 10);
    populateCategorySelect();
    $("#formTitle").textContent = "Add a transaction";
    $("#submitBtn").textContent = "Add transaction";
    $("#cancelEditBtn").hidden = true;
  }

  function startEdit(id) {
    const t = transactions.find((x) => x.id === id);
    if (!t) return;
    editingId = id;
    document.querySelector(`input[name="type"][value="${t.type}"]`).checked = true;
    populateCategorySelect();
    $("#txId").value = t.id;
    $("#txAmount").value = t.amount;
    $("#txCategory").value = t.category;
    $("#txDate").value = t.date;
    $("#txNote").value = t.note || "";
    $("#formTitle").textContent = "Edit transaction";
    $("#submitBtn").textContent = "Save changes";
    $("#cancelEditBtn").hidden = false;
    switchView("transactions");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleSubmit(e) {
    e.preventDefault();
    const type = document.querySelector('input[name="type"]:checked').value;
    const amount = parseFloat($("#txAmount").value);
    if (!(amount > 0)) return;
    const tx = {
      id: editingId || uid(),
      type,
      amount: Math.round(amount * 100) / 100,
      category: $("#txCategory").value,
      date: $("#txDate").value,
      note: $("#txNote").value.trim(),
    };
    if (editingId) {
      const i = transactions.findIndex((x) => x.id === editingId);
      transactions[i] = tx;
    } else {
      transactions.push(tx);
    }
    save();
    resetForm();
    render();
  }

  function deleteTx(id) {
    if (!confirm("Delete this transaction?")) return;
    transactions = transactions.filter((t) => t.id !== id);
    save();
    render();
  }

  // ---- Import / Export ----
  function exportData() {
    const blob = new Blob([JSON.stringify(transactions, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "finance-tracker-backup.json";
    a.click();
    URL.revokeObjectURL(url);
  }
  function importData(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!Array.isArray(data)) throw new Error("Invalid format");
        const valid = data.filter((t) => t && t.id && t.type && typeof t.amount === "number" && t.date && t.category);
        if (!confirm(`Import ${valid.length} transactions? This replaces your current data.`)) return;
        transactions = valid;
        save();
        render();
        alert("Import complete.");
      } catch (err) {
        alert("Could not import file: " + err.message);
      }
    };
    reader.readAsText(file);
  }

  // ---- Utils ----
  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // ---- Wiring ----
  function init() {
    document.querySelectorAll(".tab").forEach((t) =>
      t.addEventListener("click", () => switchView(t.dataset.view)));
    document.querySelectorAll('input[name="type"]').forEach((r) =>
      r.addEventListener("change", populateCategorySelect));
    $("#txForm").addEventListener("submit", handleSubmit);
    $("#cancelEditBtn").addEventListener("click", resetForm);
    periodFilter.addEventListener("change", render);
    searchBox.addEventListener("input", () => { if (currentView === "transactions") renderTable(filteredTx()); });

    $("#txTableBody").addEventListener("click", (e) => {
      const editId = e.target.getAttribute("data-edit");
      const delId = e.target.getAttribute("data-del");
      if (editId) startEdit(editId);
      if (delId) deleteTx(delId);
    });

    $("#exportBtn").addEventListener("click", exportData);
    $("#importBtn").addEventListener("click", () => $("#importFile").click());
    $("#importFile").addEventListener("change", (e) => {
      if (e.target.files[0]) importData(e.target.files[0]);
      e.target.value = "";
    });

    resetForm();
    if (!transactions.length) seedIfEmpty();
    render();
  }

  // Seed a few sample transactions on first ever use so the app isn't blank.
  // Dates are placed within the current month (clamped to today) so they show
  // under the default "This month" filter.
  function seedIfEmpty() {
    const today = new Date();
    const y = today.getFullYear();
    const m = today.getMonth();
    const maxDay = today.getDate();
    const onDay = (day) => {
      const d = new Date(y, m, Math.min(day, maxDay));
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    };
    transactions = [
      { id: uid(), type: "income", amount: 2400, category: "Salary", date: onDay(1), note: "Monthly pay" },
      { id: uid(), type: "expense", amount: 950, category: "Rent / Mortgage", date: onDay(1), note: "Rent" },
      { id: uid(), type: "expense", amount: 210.5, category: "Groceries", date: onDay(2), note: "Weekly shop" },
      { id: uid(), type: "expense", amount: 64.2, category: "Eating out", date: onDay(3), note: "Dinner with friends" },
      { id: uid(), type: "expense", amount: 45, category: "Subscriptions", date: onDay(2), note: "Streaming + gym" },
      { id: uid(), type: "expense", amount: 88.3, category: "Transport", date: onDay(3), note: "Fuel" },
      { id: uid(), type: "income", amount: 300, category: "Freelance", date: onDay(3), note: "Side project" },
    ];
    save();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
