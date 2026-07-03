/* ============================================================
   storage.js — persistence + settings (localStorage)
   Kept deliberately dependency-free so the app runs by just
   opening index.html. Everything lives under one namespace.
   ============================================================ */

const Store = (() => {
  const KEY = 'financeTracker.v1';

  const DEFAULTS = {
    settings: {
      currency: 'GBP',
      theme: 'light',
    },
    transactions: [],
  };

  // Suggested categories shown in the datalist (users can type anything).
  const SUGGESTED_CATEGORIES = {
    expense: [
      'Groceries', 'Rent / Mortgage', 'Utilities', 'Transport', 'Dining out',
      'Subscriptions', 'Shopping', 'Health', 'Entertainment', 'Insurance', 'Other',
    ],
    income: ['Salary', 'Freelance', 'Interest', 'Gifts', 'Refund', 'Other'],
  };

  const CURRENCY = {
    GBP: '£', USD: '$', EUR: '€', JPY: '¥', INR: '₹', CAD: '$', AUD: '$',
  };

  let state = load();

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return structuredClone(DEFAULTS);
      const parsed = JSON.parse(raw);
      return {
        settings: { ...DEFAULTS.settings, ...(parsed.settings || {}) },
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      };
    } catch (e) {
      console.warn('Could not read saved data, starting fresh.', e);
      return structuredClone(DEFAULTS);
    }
  }

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      console.error('Could not save data (storage full or blocked).', e);
    }
  }

  function id() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  return {
    // ---- transactions ----
    all() {
      // newest first
      return [...state.transactions].sort((a, b) =>
        b.date === a.date ? b.created - a.created : b.date.localeCompare(a.date)
      );
    },
    add({ type, amount, category, date, note }) {
      const tx = {
        id: id(),
        type,
        amount: Math.round(Number(amount) * 100) / 100,
        category: category.trim() || 'Other',
        date,
        note: (note || '').trim(),
        created: Date.now(),
      };
      state.transactions.push(tx);
      persist();
      return tx;
    },
    remove(txId) {
      state.transactions = state.transactions.filter((t) => t.id !== txId);
      persist();
    },
    clearAll() {
      state.transactions = [];
      persist();
    },
    replaceAll(txs) {
      state.transactions = txs;
      persist();
    },

    // ---- settings ----
    settings: () => state.settings,
    setSetting(k, v) {
      state.settings[k] = v;
      persist();
    },
    currencySymbol() {
      return CURRENCY[state.settings.currency] || '£';
    },

    // ---- meta ----
    suggestedCategories: (type) => SUGGESTED_CATEGORIES[type] || [],
    export: () => JSON.stringify(state, null, 2),
    raw: () => state,
  };
})();
