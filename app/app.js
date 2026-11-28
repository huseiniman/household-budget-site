'use strict';
/* HomeLedger — application logic.
   Owns: state in localStorage, hash routing, every page render, the monthly
   SVG chart, and all form actions (add / edit / delete transactions, edit
   budgets, add funds, create goals). No network calls, no libraries. */

var STORAGE_KEY = 'homeledger-state-v1';
var MONTH_LABEL = 'November 2026';

var state = loadState();
var editingTransactionId = null;
var transactionNotice = '';
var goalNotice = '';
var txFilter = { search: '', category: 'all', type: 'all' };

/* ------------------------------------------------------------------ state */

/** Load the saved state, or fall back to the demo household when nothing
    valid is stored yet. */
function loadState() {
  try {
    var raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneDemoData();
    var parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.transactions) ||
        typeof parsed.budgets !== 'object' || parsed.budgets === null ||
        !Array.isArray(parsed.goals)) {
      return cloneDemoData();
    }
    return parsed;
  } catch (err) {
    return cloneDemoData();
  }
}

/** Persist the current state so edits survive a reload. */
function saveState() {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/** Restore the demo household and re-render the current page. */
function resetDemoData() {
  state = cloneDemoData();
  editingTransactionId = null;
  transactionNotice = '';
  goalNotice = '';
  txFilter = { search: '', category: 'all', type: 'all' };
  saveState();
  render();
}

function onResetDemoClick() {
  if (window.confirm('Reset all data back to the November 2026 demo household? Your edits will be lost.')) {
    resetDemoData();
  }
}

/* -------------------------------------------------------------- formatting */

function formatMoney(amount) {
  var sign = amount < 0 ? '-' : '';
  return sign + '$' + Math.abs(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function formatPercent(value) {
  return value.toFixed(1) + '%';
}

/** '2026-11-28' -> 'Nov 28, 2026'. */
function formatDate(isoDate) {
  var parts = isoDate.split('-');
  var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var month = months[parseInt(parts[1], 10) - 1] || '';
  return month + ' ' + parseInt(parts[2], 10) + ', ' + parts[0];
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, function (ch) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
  });
}

function roundCents(amount) {
  return Math.round(amount * 100) / 100;
}

/* -------------------------------------------------------------- calculations */

/** Income, expenses, balance and savings rate for the current month. */
function monthTotals() {
  var income = 0;
  var expenses = 0;
  state.transactions.forEach(function (tx) {
    if (tx.type === 'income') income += tx.amount;
    else expenses += tx.amount;
  });
  income = roundCents(income);
  expenses = roundCents(expenses);
  return {
    income: income,
    expenses: expenses,
    balance: roundCents(income - expenses),
    savingsRate: income > 0 ? (income - expenses) / income * 100 : 0
  };
}

/** Total spent in one expense category this month. */
function categorySpent(category) {
  var total = 0;
  state.transactions.forEach(function (tx) {
    if (tx.type === 'expense' && tx.category === category) total += tx.amount;
  });
  return roundCents(total);
}

/** Total of all monthly budgets. */
function totalBudget() {
  var total = 0;
  EXPENSE_CATEGORIES.forEach(function (category) {
    total += state.budgets[category] || 0;
  });
  return roundCents(total);
}

/** Transactions newest first (same-day entries keep a stable order). */
function sortedTransactions() {
  return state.transactions.slice().sort(function (a, b) {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return a.id < b.id ? 1 : -1;
  });
}

/** Transactions after the current Transactions-page filters. */
function filteredTransactions() {
  var query = txFilter.search.trim().toLowerCase();
  return sortedTransactions().filter(function (tx) {
    if (txFilter.category !== 'all' && tx.category !== txFilter.category) return false;
    if (txFilter.type !== 'all' && tx.type !== txFilter.type) return false;
    if (query !== '' &&
        tx.description.toLowerCase().indexOf(query) === -1 &&
        tx.category.toLowerCase().indexOf(query) === -1) return false;
    return true;
  });
}

/** The savings goal closest to its target (highest percent saved). */
function closestGoal() {
  var best = null;
  var bestPercent = -1;
  state.goals.forEach(function (goal) {
    var percent = goal.target > 0 ? goal.saved / goal.target * 100 : 0;
    if (percent > bestPercent) {
      bestPercent = percent;
      best = goal;
    }
  });
  return best;
}

/** Six months of income vs expenses: five stored summaries plus the current
    month computed live from the transactions, so chart and ledger agree. */
function monthlySeries() {
  var totals = monthTotals();
  var series = DEMO_MONTHLY_SUMMARY.slice();
  series.push({ month: 'Nov 2026', income: totals.income, expense: totals.expenses });
  return series;
}

/* -------------------------------------------------------------- components */

function budgetTone(percent) {
  if (percent > 100) return 'over';
  if (percent >= 80) return 'warn';
  return 'ok';
}

function budgetStatusLabel(percent) {
  if (percent > 100) return 'Over budget';
  if (percent >= 80) return 'Near limit';
  return 'On track';
}

function progressBar(percent, tone) {
  var clamped = Math.max(0, Math.min(100, percent));
  return '<div class="progress"><div class="progress-fill ' + tone + '" style="width: ' +
    clamped.toFixed(1) + '%"></div></div>';
}

function categoryOptions(selected, categories) {
  return categories.map(function (category) {
    var selectedAttr = category === selected ? ' selected' : '';
    return '<option value="' + escapeHtml(category) + '"' + selectedAttr + '>' +
      escapeHtml(category) + '</option>';
  }).join('');
}

/* ------------------------------------------------------------------ routing */

var ROUTES = {
  '/dashboard': renderDashboard,
  '/transactions': renderTransactions,
  '/budgets': renderBudgets,
  '/goals': renderGoals,
  '/reports': renderReports
};

function currentRoute() {
  var hash = window.location.hash || '#/dashboard';
  var path = hash.slice(1);
  return ROUTES[path] ? path : '/dashboard';
}

function setActiveNav(route) {
  var links = document.querySelectorAll('.nav-link');
  links.forEach(function (link) {
    if (link.getAttribute('href') === '#' + route) link.classList.add('active');
    else link.classList.remove('active');
  });
}

function render() {
  var route = currentRoute();
  setActiveNav(route);
  ROUTES[route]();
}

function viewElement() {
  return document.getElementById('view');
}

/* --------------------------------------------------------------- dashboard */

function renderDashboard() {
  var totals = monthTotals();
  var recent = sortedTransactions().slice(0, 6);
  var goal = closestGoal();
  var goalPercent = goal && goal.target > 0 ? goal.saved / goal.target * 100 : 0;
  var budgetTotal = totalBudget();
  var overCategories = EXPENSE_CATEGORIES.filter(function (category) {
    return categorySpent(category) > (state.budgets[category] || 0);
  });

  var budgetRows = EXPENSE_CATEGORIES.map(function (category) {
    var spent = categorySpent(category);
    var budget = state.budgets[category] || 0;
    var percent = budget > 0 ? spent / budget * 100 : 0;
    var tone = budgetTone(percent);
    return '<div class="budget-row">' +
      '<div class="budget-head"><span class="budget-name">' + escapeHtml(category) + '</span>' +
      '<span class="budget-amount">' + formatMoney(spent) + ' of ' + formatMoney(budget) + '</span></div>' +
      progressBar(percent, tone) +
      '<div class="progress-row"><span class="' + tone + ' budget-status">' + budgetStatusLabel(percent) +
      '</span><span>' + formatPercent(percent) + '</span></div>' +
      '</div>';
  }).join('');

  var recentRows = recent.map(function (tx) {
    var sign = tx.type === 'income' ? '+' : '-';
    return '<tr><td>' + formatDate(tx.date) + '</td>' +
      '<td class="description">' + escapeHtml(tx.description) + '</td>' +
      '<td><span class="category-chip">' + escapeHtml(tx.category) + '</span></td>' +
      '<td class="amount ' + tx.type + '">' + sign + formatMoney(tx.amount) + '</td></tr>';
  }).join('');

  var insight = overCategories.length > 0
    ? '<p class="insight"><strong>Heads up:</strong> ' + escapeHtml(overCategories.join(', ')) +
      ' is over budget this month. ' +
      'You are still ' + formatMoney(roundCents(budgetTotal - totals.expenses)) +
      ' under your total monthly budget of ' + formatMoney(budgetTotal) + '.</p>'
    : '<p class="insight"><strong>On track:</strong> every category is within budget. You are ' +
      formatMoney(roundCents(budgetTotal - totals.expenses)) +
      ' under your total monthly budget of ' + formatMoney(budgetTotal) + '.</p>';

  viewElement().innerHTML =
    '<h1 class="page-title">' + MONTH_LABEL + ' at a glance</h1>' +
    '<p class="page-subtitle">Demo household — income, spending, budgets and goals for November 2026.</p>' +
    '<div class="grid grid-4">' +
      '<div class="card stat-card stat-income"><div class="stat-label">Total Income</div>' +
        '<div class="stat-value">' + formatMoney(totals.income) + '</div>' +
        '<div class="stat-note">3 paychecks and freelance jobs</div></div>' +
      '<div class="card stat-card stat-expense"><div class="stat-label">Total Expenses</div>' +
        '<div class="stat-value">' + formatMoney(totals.expenses) + '</div>' +
        '<div class="stat-note">' + state.transactions.filter(function (t) { return t.type === 'expense'; }).length + ' purchases and bills</div></div>' +
      '<div class="card stat-card stat-balance"><div class="stat-label">Balance</div>' +
        '<div class="stat-value">' + formatMoney(totals.balance) + '</div>' +
        '<div class="stat-note">Income minus expenses</div></div>' +
      '<div class="card stat-card stat-rate"><div class="stat-label">Savings Rate</div>' +
        '<div class="stat-value">' + formatPercent(totals.savingsRate) + '</div>' +
        '<div class="stat-note">Of income kept this month</div></div>' +
    '</div>' +
    insight +
    '<div class="grid grid-dashboard">' +
      '<section class="card"><h2 class="section-title" style="margin-top:0">Recent transactions</h2>' +
        '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Amount</th></tr></thead>' +
        '<tbody>' + recentRows + '</tbody></table></div>' +
        '<p style="margin:14px 0 0"><a class="btn btn-ghost" href="#/transactions">See all transactions</a></p></section>' +
      '<div class="grid">' +
        '<section class="card"><h2 class="section-title" style="margin-top:0">Budgets this month</h2>' +
          budgetRows +
          '<p style="margin:14px 0 0"><a class="btn btn-ghost" href="#/budgets">Manage budgets</a></p></section>' +
        (goal ?
          '<section class="card"><h2 class="section-title" style="margin-top:0">Closest goal</h2>' +
          '<h3 style="margin:0 0 4px">' + escapeHtml(goal.name) + '</h3>' +
          '<p class="muted" style="margin:0 0 12px">' + formatMoney(goal.saved) + ' saved of ' + formatMoney(goal.target) + '</p>' +
          progressBar(goalPercent, 'goal') +
          '<p class="goal-remaining"><strong>' + formatMoney(roundCents(goal.target - goal.saved)) + '</strong> to go — ' + formatPercent(goalPercent) + ' there</p>' +
          '<p style="margin:0"><a class="btn btn-ghost" href="#/goals">View all goals</a></p></section>'
        : '') +
      '</div>' +
    '</div>';
}

/* ------------------------------------------------------------ transactions */

function renderTransactions() {
  var editing = editingTransactionId
    ? state.transactions.find(function (tx) { return tx.id === editingTransactionId; })
    : null;
  var formType = editing ? editing.type : 'expense';
  var formCategory = editing ? editing.category : 'Food & Groceries';
  var allCategories = INCOME_CATEGORIES.concat(EXPENSE_CATEGORIES);

  viewElement().innerHTML =
    '<h1 class="page-title">Transactions</h1>' +
    '<p class="page-subtitle">Every dollar in and out for ' + MONTH_LABEL + '. Add, edit, filter or delete — everything saves automatically.</p>' +
    '<section class="card" style="margin-bottom:16px"><h2 class="section-title" style="margin-top:0">' +
      (editing ? 'Edit transaction' : 'Add a transaction') + '</h2>' +
      '<form id="tx-form">' +
        '<div class="form-grid">' +
          '<div><label for="tx-date">Date</label>' +
            '<input type="date" id="tx-date" required value="' + (editing ? editing.date : '2026-11-28') + '"></div>' +
          '<div class="field-wide"><label for="tx-description">Description</label>' +
            '<input type="text" id="tx-description" required maxlength="120" placeholder="e.g. Weekly groceries at Costco" value="' + (editing ? escapeHtml(editing.description) : '') + '"></div>' +
          '<div><label for="tx-type">Type</label>' +
            '<select id="tx-type">' +
              '<option value="expense"' + (formType === 'expense' ? ' selected' : '') + '>Expense</option>' +
              '<option value="income"' + (formType === 'income' ? ' selected' : '') + '>Income</option>' +
            '</select></div>' +
          '<div><label for="tx-category">Category</label>' +
            '<select id="tx-category">' + categoryOptions(formCategory, formType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES) + '</select></div>' +
          '<div><label for="tx-amount">Amount (USD)</label>' +
            '<input type="number" id="tx-amount" required min="0.01" step="0.01" placeholder="0.00" value="' + (editing ? editing.amount.toFixed(2) : '') + '"></div>' +
        '</div>' +
        '<div class="form-actions">' +
          '<button type="submit" class="btn">' + (editing ? 'Save changes' : 'Add transaction') + '</button>' +
          (editing ? '<button type="button" class="btn btn-ghost" id="tx-cancel-edit">Cancel</button>' : '') +
          '<span class="form-message" id="tx-message">' + escapeHtml(transactionNotice) + '</span>' +
        '</div>' +
      '</form></section>' +
    '<section class="card"><h2 class="section-title" style="margin-top:0">All transactions</h2>' +
      '<div class="filter-bar">' +
        '<input type="search" id="filter-search" placeholder="Search description or category" value="' + escapeHtml(txFilter.search) + '" aria-label="Search transactions">' +
        '<select id="filter-category" aria-label="Filter by category">' +
          '<option value="all">All categories</option>' + categoryOptions(txFilter.category === 'all' ? '' : txFilter.category, allCategories) +
        '</select>' +
        '<select id="filter-type" aria-label="Filter by type">' +
          '<option value="all"' + (txFilter.type === 'all' ? ' selected' : '') + '>Income &amp; expenses</option>' +
          '<option value="income"' + (txFilter.type === 'income' ? ' selected' : '') + '>Income only</option>' +
          '<option value="expense"' + (txFilter.type === 'expense' ? ' selected' : '') + '>Expenses only</option>' +
        '</select>' +
      '</div>' +
      '<p class="muted" id="tx-count" style="margin:0 0 8px"></p>' +
      '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Type</th><th>Amount</th><th>Actions</th></tr></thead>' +
      '<tbody id="tx-rows"></tbody></table></div>' +
      '<p class="empty-note" id="tx-empty" hidden>No transactions match these filters. Try clearing the search or choosing another category.</p>' +
    '</section>';

  transactionNotice = '';
  bindTransactionPage();
  renderTransactionRows();
}

function bindTransactionPage() {
  document.getElementById('tx-form').addEventListener('submit', onTransactionFormSubmit);
  document.getElementById('tx-type').addEventListener('change', function () {
    var type = document.getElementById('tx-type').value;
    var categorySelect = document.getElementById('tx-category');
    var categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    categorySelect.innerHTML = categoryOptions(categories[0], categories);
  });
  var cancelButton = document.getElementById('tx-cancel-edit');
  if (cancelButton) {
    cancelButton.addEventListener('click', function () {
      editingTransactionId = null;
      renderTransactions();
    });
  }
  document.getElementById('filter-search').addEventListener('input', function () {
    txFilter.search = document.getElementById('filter-search').value;
    renderTransactionRows();
  });
  document.getElementById('filter-category').addEventListener('change', function () {
    txFilter.category = document.getElementById('filter-category').value;
    renderTransactionRows();
  });
  document.getElementById('filter-type').addEventListener('change', function () {
    txFilter.type = document.getElementById('filter-type').value;
    renderTransactionRows();
  });
}

function renderTransactionRows() {
  var rows = document.getElementById('tx-rows');
  if (!rows) return;
  var list = filteredTransactions();
  document.getElementById('tx-count').textContent =
    'Showing ' + list.length + ' of ' + state.transactions.length + ' transactions';
  document.getElementById('tx-empty').hidden = list.length > 0;
  rows.innerHTML = list.map(function (tx) {
    var sign = tx.type === 'income' ? '+' : '-';
    return '<tr><td>' + formatDate(tx.date) + '</td>' +
      '<td class="description">' + escapeHtml(tx.description) + '</td>' +
      '<td><span class="category-chip">' + escapeHtml(tx.category) + '</span></td>' +
      '<td><span class="type-badge ' + tx.type + '">' + (tx.type === 'income' ? 'Income' : 'Expense') + '</span></td>' +
      '<td class="amount ' + tx.type + '">' + sign + formatMoney(tx.amount) + '</td>' +
      '<td><button type="button" class="link-btn tx-edit" data-id="' + tx.id + '">Edit</button>' +
      '<button type="button" class="link-btn danger tx-delete" data-id="' + tx.id + '">Delete</button></td></tr>';
  }).join('');
  rows.querySelectorAll('.tx-edit').forEach(function (button) {
    button.addEventListener('click', function () {
      editingTransactionId = button.getAttribute('data-id');
      renderTransactions();
      var form = document.getElementById('tx-form');
      if (form) form.scrollIntoView();
    });
  });
  rows.querySelectorAll('.tx-delete').forEach(function (button) {
    button.addEventListener('click', function () {
      deleteTransaction(button.getAttribute('data-id'));
    });
  });
}

function onTransactionFormSubmit(event) {
  event.preventDefault();
  var date = document.getElementById('tx-date').value;
  var description = document.getElementById('tx-description').value.trim();
  var category = document.getElementById('tx-category').value;
  var amount = parseFloat(document.getElementById('tx-amount').value);
  var type = document.getElementById('tx-type').value;
  var message = document.getElementById('tx-message');
  if (!date || !description || !category || !(amount > 0)) {
    message.textContent = 'Please fill in every field with an amount above $0.';
    return;
  }
  amount = roundCents(amount);
  if (editingTransactionId) {
    var existing = state.transactions.find(function (tx) { return tx.id === editingTransactionId; });
    if (existing) {
      existing.date = date;
      existing.description = description;
      existing.category = category;
      existing.type = type;
      existing.amount = amount;
    }
    transactionNotice = 'Transaction updated.';
    editingTransactionId = null;
  } else {
    state.transactions.push({
      id: 'tx-' + Date.now(),
      date: date,
      description: description,
      category: category,
      type: type,
      amount: amount
    });
    transactionNotice = 'Transaction added.';
  }
  saveState();
  renderTransactions();
}

function deleteTransaction(id) {
  var tx = state.transactions.find(function (item) { return item.id === id; });
  if (!tx) return;
  var label = tx.description + ' (' + (tx.type === 'income' ? '+' : '-') + formatMoney(tx.amount) + ')';
  if (window.confirm('Delete "' + label + '"? This cannot be undone.')) {
    state.transactions = state.transactions.filter(function (item) { return item.id !== id; });
    if (editingTransactionId === id) editingTransactionId = null;
    transactionNotice = 'Transaction deleted.';
    saveState();
    renderTransactions();
  }
}

/* ----------------------------------------------------------------- budgets */

function renderBudgets() {
  var totals = monthTotals();
  var budgetTotal = totalBudget();
  var remaining = roundCents(budgetTotal - totals.expenses);

  var cards = EXPENSE_CATEGORIES.map(function (category, index) {
    var spent = categorySpent(category);
    var budget = state.budgets[category] || 0;
    var percent = budget > 0 ? spent / budget * 100 : 0;
    var tone = budgetTone(percent);
    var left = roundCents(budget - spent);
    var remainingText = left >= 0
      ? '<strong>' + formatMoney(left) + '</strong> left'
      : '<strong>' + formatMoney(Math.abs(left)) + '</strong> over budget';
    return '<article class="card budget-card"><h3>' + escapeHtml(category) + '</h3>' +
      '<div class="progress-row"><span>' + formatMoney(spent) + ' spent of ' + formatMoney(budget) + '</span>' +
      '<span class="budget-status ' + tone + '">' + budgetStatusLabel(percent) + ' · ' + formatPercent(percent) + '</span></div>' +
      progressBar(percent, tone) +
      '<p class="budget-remaining">' + remainingText + '</p>' +
      '<div class="budget-edit"><label for="budget-input-' + index + '">Monthly budget</label>' +
      '<input type="number" id="budget-input-' + index + '" min="0" step="1" value="' + budget + '" aria-label="Monthly budget for ' + escapeHtml(category) + '">' +
      '<button type="button" class="btn btn-small budget-save" data-index="' + index + '">Save</button></div>' +
      '</article>';
  }).join('');

  viewElement().innerHTML =
    '<h1 class="page-title">Budgets</h1>' +
    '<p class="page-subtitle">Monthly spending limits per category for ' + MONTH_LABEL + '. Change any budget and it saves right away.</p>' +
    '<div class="grid grid-3" style="margin-bottom:16px">' +
      '<div class="card stat-card"><div class="stat-label">Total Budget</div>' +
        '<div class="stat-value">' + formatMoney(budgetTotal) + '</div></div>' +
      '<div class="card stat-card"><div class="stat-label">Total Spent</div>' +
        '<div class="stat-value">' + formatMoney(totals.expenses) + '</div></div>' +
      '<div class="card stat-card"><div class="stat-label">Remaining</div>' +
        '<div class="stat-value">' + formatMoney(remaining) + '</div>' +
        '<div class="stat-note">' + formatPercent(budgetTotal > 0 ? totals.expenses / budgetTotal * 100 : 0) + ' of the total budget used</div></div>' +
    '</div>' +
    '<div class="grid grid-2">' + cards + '</div>';

  document.querySelectorAll('.budget-save').forEach(function (button) {
    button.addEventListener('click', function () {
      var index = parseInt(button.getAttribute('data-index'), 10);
      var category = EXPENSE_CATEGORIES[index];
      var input = document.getElementById('budget-input-' + index);
      var value = parseFloat(input.value);
      if (isNaN(value) || value < 0) {
        input.value = state.budgets[category];
        return;
      }
      state.budgets[category] = roundCents(value);
      saveState();
      renderBudgets();
    });
  });
}

/* ------------------------------------------------------------------- goals */

function renderGoals() {
  var totalSaved = roundCents(state.goals.reduce(function (sum, goal) { return sum + goal.saved; }, 0));
  var totalTarget = roundCents(state.goals.reduce(function (sum, goal) { return sum + goal.target; }, 0));

  var cards = state.goals.map(function (goal, index) {
    var percent = goal.target > 0 ? goal.saved / goal.target * 100 : 0;
    var remaining = roundCents(goal.target - goal.saved);
    var done = remaining <= 0;
    return '<article class="card goal-card"><h3>' + escapeHtml(goal.name) + '</h3>' +
      '<p class="goal-target">' + formatMoney(goal.saved) + ' saved of ' + formatMoney(goal.target) + ' target</p>' +
      progressBar(percent, 'goal') +
      (done
        ? '<p class="goal-remaining"><span class="goal-done">Goal reached!</span></p>'
        : '<p class="goal-remaining"><strong>' + formatMoney(remaining) + '</strong> to go — ' + formatPercent(percent) + ' there</p>') +
      '<div class="add-funds">' +
        '<input type="number" id="fund-input-' + index + '" min="0.01" step="0.01" placeholder="Amount" aria-label="Amount to add to ' + escapeHtml(goal.name) + '">' +
        '<button type="button" class="btn btn-small fund-add" data-index="' + index + '">Add funds</button>' +
      '</div></article>';
  }).join('');

  viewElement().innerHTML =
    '<h1 class="page-title">Savings goals</h1>' +
    '<p class="page-subtitle">What the household is saving for. Add money to a goal whenever you set some aside.</p>' +
    '<div class="grid grid-2" style="margin-bottom:16px">' +
      '<div class="card stat-card"><div class="stat-label">Total Saved</div>' +
        '<div class="stat-value">' + formatMoney(totalSaved) + '</div>' +
        '<div class="stat-note">Across ' + state.goals.length + ' goals</div></div>' +
      '<div class="card stat-card"><div class="stat-label">Still To Save</div>' +
        '<div class="stat-value">' + formatMoney(roundCents(totalTarget - totalSaved)) + '</div>' +
        '<div class="stat-note">Combined target ' + formatMoney(totalTarget) + '</div></div>' +
    '</div>' +
    '<div class="grid grid-3">' + cards + '</div>' +
    '<section class="card" style="margin-top:16px"><h2 class="section-title" style="margin-top:0">Create a new goal</h2>' +
      '<form id="goal-form"><div class="form-grid">' +
        '<div class="field-wide"><label for="goal-name">Goal name</label>' +
          '<input type="text" id="goal-name" required maxlength="80" placeholder="e.g. New washing machine"></div>' +
        '<div><label for="goal-target">Target amount (USD)</label>' +
          '<input type="number" id="goal-target" required min="1" step="1" placeholder="500"></div>' +
      '</div>' +
      '<div class="form-actions"><button type="submit" class="btn">Create goal</button>' +
      '<span class="form-message">' + escapeHtml(goalNotice) + '</span></div></form></section>';

  goalNotice = '';
  document.getElementById('goal-form').addEventListener('submit', onNewGoalSubmit);
  document.querySelectorAll('.fund-add').forEach(function (button) {
    button.addEventListener('click', function () {
      var index = parseInt(button.getAttribute('data-index'), 10);
      var input = document.getElementById('fund-input-' + index);
      var amount = parseFloat(input.value);
      if (!(amount > 0)) {
        goalNotice = 'Enter an amount above $0 to add funds.';
        renderGoals();
        return;
      }
      state.goals[index].saved = roundCents(state.goals[index].saved + amount);
      goalNotice = formatMoney(amount) + ' added to ' + state.goals[index].name + '.';
      saveState();
      renderGoals();
    });
  });
}

function onNewGoalSubmit(event) {
  event.preventDefault();
  var name = document.getElementById('goal-name').value.trim();
  var target = parseFloat(document.getElementById('goal-target').value);
  if (!name || !(target > 0)) {
    goalNotice = 'Give the goal a name and a target above $0.';
    renderGoals();
    return;
  }
  state.goals.push({ id: 'goal-' + Date.now(), name: name, target: roundCents(target), saved: 0 });
  goalNotice = 'Goal "' + name + '" created.';
  saveState();
  renderGoals();
}

/* ----------------------------------------------------------------- reports */

function monthlyBarChart(months) {
  var width = 660;
  var height = 320;
  var padLeft = 56;
  var padRight = 12;
  var padTop = 30;
  var padBottom = 30;
  var chartWidth = width - padLeft - padRight;
  var chartHeight = height - padTop - padBottom;
  var maxValue = 0;
  months.forEach(function (m) {
    maxValue = Math.max(maxValue, m.income, m.expense);
  });
  maxValue = Math.ceil(maxValue * 1.1 / 500) * 500;
  var slot = chartWidth / months.length;
  var barWidth = Math.min(34, slot / 3);
  var parts = [];
  parts.push('<svg class="chart-svg" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="Bar chart of monthly income versus expenses for the last six months">');
  var i;
  for (i = 0; i <= 4; i++) {
    var gridValue = maxValue * i / 4;
    var y = padTop + chartHeight - chartHeight * i / 4;
    parts.push('<line x1="' + padLeft + '" y1="' + y.toFixed(1) + '" x2="' + (width - padRight) + '" y2="' + y.toFixed(1) + '" stroke="#e2e8f0" stroke-width="1"/>');
    parts.push('<text x="' + (padLeft - 8) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-size="11" fill="#94a3b8">$' + Math.round(gridValue).toLocaleString('en-US') + '</text>');
  }
  months.forEach(function (m, index) {
    var center = padLeft + slot * index + slot / 2;
    var incomeHeight = chartHeight * m.income / maxValue;
    var expenseHeight = chartHeight * m.expense / maxValue;
    var base = padTop + chartHeight;
    parts.push('<rect x="' + (center - barWidth - 3).toFixed(1) + '" y="' + (base - incomeHeight).toFixed(1) + '" width="' + barWidth + '" height="' + incomeHeight.toFixed(1) + '" rx="3" fill="#047857"/>');
    parts.push('<rect x="' + (center + 3).toFixed(1) + '" y="' + (base - expenseHeight).toFixed(1) + '" width="' + barWidth + '" height="' + expenseHeight.toFixed(1) + '" rx="3" fill="#e11d48"/>');
    parts.push('<text x="' + (center - barWidth / 2 - 3).toFixed(1) + '" y="' + (base - incomeHeight - 6).toFixed(1) + '" text-anchor="middle" font-size="10" fill="#065f46" font-weight="700">$' + Math.round(m.income).toLocaleString('en-US') + '</text>');
    parts.push('<text x="' + (center + barWidth / 2 + 3).toFixed(1) + '" y="' + (base - expenseHeight - 6).toFixed(1) + '" text-anchor="middle" font-size="10" fill="#e11d48" font-weight="700">$' + Math.round(m.expense).toLocaleString('en-US') + '</text>');
    parts.push('<text x="' + center.toFixed(1) + '" y="' + (base + 18).toFixed(1) + '" text-anchor="middle" font-size="12" fill="#475569">' + escapeHtml(m.month) + '</text>');
  });
  parts.push('</svg>');
  return parts.join('');
}

function renderReports() {
  var months = monthlySeries();
  var totals = monthTotals();
  var sixIncome = roundCents(months.reduce(function (sum, m) { return sum + m.income; }, 0));
  var sixExpense = roundCents(months.reduce(function (sum, m) { return sum + m.expense; }, 0));
  var avgSavings = roundCents((sixIncome - sixExpense) / months.length);
  var lowest = months.slice().sort(function (a, b) { return a.expense - b.expense; })[0];

  var categoryRows = EXPENSE_CATEGORIES.map(function (category) {
    return { category: category, spent: categorySpent(category) };
  }).filter(function (row) { return row.spent > 0; })
    .sort(function (a, b) { return b.spent - a.spent; });
  var breakdown = categoryRows.map(function (row) {
    var percent = totals.expenses > 0 ? row.spent / totals.expenses * 100 : 0;
    return '<div class="cat-bar-row"><div class="cat-bar-head"><span>' + escapeHtml(row.category) + '</span>' +
      '<span>' + formatMoney(row.spent) + ' · <span class="cat-pct">' + formatPercent(percent) + '</span></span></div>' +
      progressBar(percent, 'goal') + '</div>';
  }).join('');

  viewElement().innerHTML =
    '<h1 class="page-title">Reports</h1>' +
    '<p class="page-subtitle">Six months of income and spending, and where the November money went. November is computed live from your transactions.</p>' +
    '<div class="grid grid-3" style="margin-bottom:16px">' +
      '<div class="card stat-card"><div class="stat-label">Income · 6 months</div>' +
        '<div class="stat-value">' + formatMoney(sixIncome) + '</div></div>' +
      '<div class="card stat-card"><div class="stat-label">Expenses · 6 months</div>' +
        '<div class="stat-value">' + formatMoney(sixExpense) + '</div></div>' +
      '<div class="card stat-card"><div class="stat-label">Avg. monthly savings</div>' +
        '<div class="stat-value">' + formatMoney(avgSavings) + '</div>' +
        '<div class="stat-note">Lowest-spending month: ' + escapeHtml(lowest.month) + ' (' + formatMoney(lowest.expense) + ')</div></div>' +
    '</div>' +
    '<section class="card chart-card"><h2 class="section-title" style="margin-top:0">Income vs expenses — last 6 months</h2>' +
      '<div class="chart-legend"><span><span class="legend-swatch income"></span>Income</span>' +
      '<span><span class="legend-swatch expense"></span>Expenses</span></div>' +
      monthlyBarChart(months) +
    '</section>' +
    '<section class="card" style="margin-top:16px"><h2 class="section-title" style="margin-top:0">Where November spending went</h2>' +
      breakdown +
      '<p class="muted" style="margin:14px 0 0">Total November expenses: <strong>' + formatMoney(totals.expenses) + '</strong>. ' +
      'Housing and groceries together are ' +
      formatPercent(totals.expenses > 0 ? (categorySpent('Housing & Utilities') + categorySpent('Food & Groceries')) / totals.expenses * 100 : 0) +
      ' of all spending.</p></section>';
}

/* -------------------------------------------------------------------- init */

window.addEventListener('hashchange', render);
document.getElementById('reset-demo').addEventListener('click', onResetDemoClick);
render();
