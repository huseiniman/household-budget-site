'use strict';
/* HomeLedger demo data — the November 2026 household used when the site
   first loads (or after "Reset demo data"). Nothing here is fetched: it is
   plain data this file owns, and the app copies it into localStorage. */

var DEMO_MONTH_LABEL = 'November 2026';

/* Expense categories, each with a monthly budget. Income has its own list. */
var EXPENSE_CATEGORIES = [
  'Food & Groceries',
  'Housing & Utilities',
  'Transport',
  'Entertainment',
  'Health',
  'Shopping',
  'Other'
];

var INCOME_CATEGORIES = ['Salary', 'Freelance', 'Other Income'];

/* Monthly budget per expense category, in US dollars. */
var DEMO_BUDGETS = {
  'Food & Groceries': 900,
  'Housing & Utilities': 1200,
  'Transport': 300,
  'Entertainment': 200,
  'Health': 250,
  'Shopping': 200,
  'Other': 200
};

/* Savings goals shown on the Goals page. */
var DEMO_GOALS = [
  { id: 'goal-emergency', name: 'Emergency Fund', target: 2000, saved: 1250 },
  { id: 'goal-holiday', name: 'Holiday Trip — Bali', target: 1500, saved: 620 },
  { id: 'goal-laptop', name: 'New Laptop', target: 900, saved: 540 }
];

/* 32 demo transactions for November 2026.
   Income: $3,400.00 + $520.00 + $280.00 = $4,200.00.
   Expenses: $2,915.97 across 29 purchases and bills.
   Balance: $1,284.03 — a 30.6% savings rate. */
var DEMO_TRANSACTIONS = [
  { id: 'tx-001', date: '2026-11-01', description: 'Salary — Maple & Co.', category: 'Salary', type: 'income', amount: 3400.00 },
  { id: 'tx-002', date: '2026-11-02', description: 'Whole Foods Market', category: 'Food & Groceries', type: 'expense', amount: 142.50 },
  { id: 'tx-003', date: '2026-11-03', description: 'Rent — Maple Apartments', category: 'Housing & Utilities', type: 'expense', amount: 900.00 },
  { id: 'tx-004', date: '2026-11-04', description: 'Shell — gas', category: 'Transport', type: 'expense', amount: 48.20 },
  { id: 'tx-005', date: '2026-11-05', description: "Trader Joe's", category: 'Food & Groceries', type: 'expense', amount: 86.30 },
  { id: 'tx-006', date: '2026-11-06', description: 'Electric bill — City Power', category: 'Housing & Utilities', type: 'expense', amount: 96.40 },
  { id: 'tx-007', date: '2026-11-07', description: 'Movie night — AMC Theatres', category: 'Entertainment', type: 'expense', amount: 34.50 },
  { id: 'tx-008', date: '2026-11-08', description: 'CVS Pharmacy', category: 'Health', type: 'expense', amount: 42.35 },
  { id: 'tx-009', date: '2026-11-09', description: 'Whole Foods Market', category: 'Food & Groceries', type: 'expense', amount: 128.75 },
  { id: 'tx-010', date: '2026-11-09', description: 'Amazon — kitchen towels', category: 'Shopping', type: 'expense', amount: 38.99 },
  { id: 'tx-011', date: '2026-11-10', description: 'Water & sewer — City Water', category: 'Housing & Utilities', type: 'expense', amount: 54.20 },
  { id: 'tx-012', date: '2026-11-11', description: 'Shell — gas', category: 'Transport', type: 'expense', amount: 52.75 },
  { id: 'tx-013', date: '2026-11-12', description: 'Costco Wholesale', category: 'Food & Groceries', type: 'expense', amount: 164.20 },
  { id: 'tx-014', date: '2026-11-12', description: "Haircut — Tony's Barbershop", category: 'Other', type: 'expense', amount: 28.00 },
  { id: 'tx-015', date: '2026-11-13', description: 'Freelance — logo design for Bloom Studio', category: 'Freelance', type: 'income', amount: 520.00 },
  { id: 'tx-016', date: '2026-11-13', description: 'Netflix subscription', category: 'Entertainment', type: 'expense', amount: 15.49 },
  { id: 'tx-017', date: '2026-11-14', description: 'Internet — Fiber 500 Mbps', category: 'Housing & Utilities', type: 'expense', amount: 65.00 },
  { id: 'tx-018', date: '2026-11-15', description: 'Dinner at Olive Garden', category: 'Food & Groceries', type: 'expense', amount: 64.30 },
  { id: 'tx-019', date: '2026-11-15', description: 'Metro monthly pass', category: 'Transport', type: 'expense', amount: 78.00 },
  { id: 'tx-020', date: '2026-11-16', description: "Trader Joe's", category: 'Food & Groceries', type: 'expense', amount: 74.60 },
  { id: 'tx-021', date: '2026-11-17', description: 'Dental checkup — Bright Smile Clinic', category: 'Health', type: 'expense', amount: 120.00 },
  { id: 'tx-022', date: '2026-11-18', description: 'Shell — gas', category: 'Transport', type: 'expense', amount: 44.90 },
  { id: 'tx-023', date: '2026-11-19', description: 'Whole Foods Market', category: 'Food & Groceries', type: 'expense', amount: 119.40 },
  { id: 'tx-024', date: '2026-11-20', description: 'Concert tickets — The Lumineers', category: 'Entertainment', type: 'expense', amount: 89.00 },
  { id: 'tx-025', date: '2026-11-21', description: 'Weekend shifts — Riverside Café', category: 'Freelance', type: 'income', amount: 280.00 },
  { id: 'tx-026', date: '2026-11-21', description: 'Uniqlo — winter jacket', category: 'Shopping', type: 'expense', amount: 89.90 },
  { id: 'tx-027', date: '2026-11-22', description: 'Coffee & brunch — Blue Bottle', category: 'Food & Groceries', type: 'expense', amount: 28.40 },
  { id: 'tx-028', date: '2026-11-22', description: 'Gym membership — FitLife', category: 'Health', type: 'expense', amount: 35.00 },
  { id: 'tx-029', date: '2026-11-23', description: 'Costco Wholesale', category: 'Food & Groceries', type: 'expense', amount: 132.85 },
  { id: 'tx-030', date: '2026-11-26', description: 'Birthday gift for Mom', category: 'Other', type: 'expense', amount: 45.00 },
  { id: 'tx-031', date: '2026-11-27', description: 'Spotify subscription', category: 'Entertainment', type: 'expense', amount: 11.99 },
  { id: 'tx-032', date: '2026-11-28', description: 'Plumber — fixed leaking tap', category: 'Other', type: 'expense', amount: 85.00 }
];

/* Income and expenses of the five months before November, as stored monthly
   summaries. November itself is always computed live from the transactions
   above, so the Reports chart and the Transactions page can never disagree. */
var DEMO_MONTHLY_SUMMARY = [
  { month: 'Jun 2026', income: 4100, expense: 2650 },
  { month: 'Jul 2026', income: 4150, expense: 2890 },
  { month: 'Aug 2026', income: 4200, expense: 2740 },
  { month: 'Sep 2026', income: 4100, expense: 3010 },
  { month: 'Oct 2026', income: 4250, expense: 2820 }
];

/** A fresh, independent copy of the demo state (transactions, budgets, goals). */
function cloneDemoData() {
  return {
    transactions: JSON.parse(JSON.stringify(DEMO_TRANSACTIONS)),
    budgets: JSON.parse(JSON.stringify(DEMO_BUDGETS)),
    goals: JSON.parse(JSON.stringify(DEMO_GOALS))
  };
}
