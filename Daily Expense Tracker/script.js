/* =========================================
   Daily Expense Tracker — script.js
   Single file with:
     1. localStorage helpers (shared)
     2. Dashboard page logic
     3. Add Expense page logic
     4. Expense List page logic
   Each page init checks its own elements
   and runs only on the right page.
   ========================================= */

/* ---------- 1. Storage helpers ---------- */
const STORAGE_KEY = 'det_expenses_v1';

function getExpenses() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
}

function saveExpenses(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

function addExpense(expense) {
  const list = getExpenses();
  list.push({ id: Date.now().toString(), ...expense });
  saveExpenses(list);
}

function deleteExpense(id) {
  saveExpenses(getExpenses().filter(e => e.id !== id));
}

/* ---------- Formatters ---------- */
function formatMoney(n) {
  return '$' + Number(n).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function todayIso() {
  const d = new Date();
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function currentMonthIso() {
  return todayIso().slice(0, 7);
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

/* ---------- Boot ---------- */
document.addEventListener('DOMContentLoaded', () => {
  initDashboard();
  initAddForm();
  initExpenseList();
});

/* ---------- 2. Dashboard ---------- */
function initDashboard() {
  const totalEl = document.getElementById('totalSpent');
  if (!totalEl) return;

  const expenses = getExpenses();
  const total = expenses.reduce((s, e) => s + Number(e.amount), 0);
  const month = currentMonthIso();
  const monthTotal = expenses
    .filter(e => e.date.startsWith(month))
    .reduce((s, e) => s + Number(e.amount), 0);

  totalEl.textContent = formatMoney(total);
  document.getElementById('monthSpent').textContent = formatMoney(monthTotal);
  document.getElementById('recordCount').textContent = expenses.length;

  const list = document.getElementById('recentList');
  const empty = document.getElementById('emptyState');

  if (expenses.length === 0) {
    list.style.display = 'none';
    empty.style.display = 'block';
    return;
  }

  const recent = [...expenses]
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
    .slice(0, 5);

  list.innerHTML = recent.map(e => renderExpenseRow(e, false)).join('');
}

/* ---------- 3. Add Expense form ---------- */
function initAddForm() {
  const form = document.getElementById('expenseForm');
  if (!form) return;

  const msg = document.getElementById('formMsg');
  const dateInput = document.getElementById('date');

  dateInput.value = todayIso();
  dateInput.max = todayIso();

  form.addEventListener('submit', e => {
    e.preventDefault();
    const amount = parseFloat(document.getElementById('amount').value);
    const category = document.getElementById('category').value;
    const date = dateInput.value;
    const description = document.getElementById('description').value.trim();

    if (!amount || amount <= 0) return showMsg(msg, 'Please enter a valid amount greater than 0.', 'error');
    if (!category) return showMsg(msg, 'Please select a category.', 'error');
    if (!date) return showMsg(msg, 'Please pick a date.', 'error');

    addExpense({ amount, category, date, description });
    showMsg(msg, 'Expense saved successfully.', 'success');
    form.reset();
    dateInput.value = todayIso();
  });

  form.addEventListener('reset', () => {
    hideMsg(msg);
    setTimeout(() => { dateInput.value = todayIso(); }, 0);
  });
}

function showMsg(el, text, type) {
  el.textContent = text;
  el.className = `alert show ${type}`;
  if (type === 'success') setTimeout(() => hideMsg(el), 2500);
}
function hideMsg(el) {
  el.className = 'alert';
  el.textContent = '';
}

/* ---------- 4. Expense List ---------- */
function initExpenseList() {
  const listEl = document.getElementById('expenseList');
  if (!listEl) return;

  const catSel = document.getElementById('filterCategory');
  const monthInput = document.getElementById('filterMonth');
  const clearBtn = document.getElementById('clearFilters');
  const statsEl = document.getElementById('filterStats');
  const emptyEl = document.getElementById('emptyState');

  catSel.addEventListener('change', render);
  monthInput.addEventListener('change', render);
  clearBtn.addEventListener('click', () => {
    catSel.value = '';
    monthInput.value = '';
    render();
  });

  listEl.addEventListener('click', e => {
    const btn = e.target.closest('.delete-btn');
    if (!btn) return;
    if (confirm('Delete this expense?')) {
      deleteExpense(btn.dataset.id);
      render();
    }
  });

  render();

  function render() {
    const cat = catSel.value;
    const month = monthInput.value;

    const filtered = getExpenses()
      .filter(e => (cat ? e.category === cat : true))
      .filter(e => (month ? e.date.startsWith(month) : true))
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

    const total = filtered.reduce((s, e) => s + Number(e.amount), 0);
    statsEl.innerHTML =
      `Showing <strong>${filtered.length}</strong> expense${filtered.length === 1 ? '' : 's'}` +
      ` · Total: <strong>${formatMoney(total)}</strong>`;

    if (filtered.length === 0) {
      listEl.innerHTML = '';
      emptyEl.style.display = 'block';
      return;
    }
    emptyEl.style.display = 'none';
    listEl.innerHTML = filtered.map(e => renderExpenseRow(e, true)).join('');
  }
}

/* ---------- Shared row renderer ---------- */
function renderExpenseRow(e, withDelete) {
  const desc = e.description
    ? escapeHtml(e.description)
    : '<span class="expense-desc empty">No description</span>';
  const deleteHtml = withDelete
    ? `<button class="delete-btn" data-id="${e.id}" title="Delete" aria-label="Delete">×</button>`
    : '';
  return `
    <li class="expense-item">
      <span class="expense-date">${formatDate(e.date)}</span>
      <span class="badge ${e.category.toLowerCase()}">${e.category}</span>
      <span class="expense-desc">${desc}</span>
      <span class="expense-amount">${formatMoney(e.amount)}</span>
      ${deleteHtml}
    </li>
  `;
}
