/* ===========================================
   MoneyLogger — app.js
   Full vanilla JS SPA with localStorage persistence
=========================================== */
'use strict';

// ─── CONSTANTS ───────────────────────────────────
const STORAGE_KEY = 'moneylogger_transactions';
const BUDGET_KEY  = 'moneylogger_budget';
const THEME_KEY   = 'moneylogger_theme';
const VIEW_KEY    = 'moneylogger_view';

const CATEGORIES = [
  { id: 'Food & Dining',   icon: '🍔', color: '#f97316' },
  { id: 'Transportation',  icon: '🚗', color: '#3b82f6' },
  { id: 'Shopping',        icon: '🛍️', color: '#ec4899' },
  { id: 'Entertainment',   icon: '🎬', color: '#a855f7' },
  { id: 'Health',          icon: '💊', color: '#10b981' },
  { id: 'Utilities',       icon: '💡', color: '#f59e0b' },
  { id: 'Education',       icon: '📚', color: '#06b6d4' },
  { id: 'Travel',          icon: '✈️', color: '#8b5cf6' },
  { id: 'Housing',         icon: '🏠', color: '#64748b' },
  { id: 'Other',           icon: '📌', color: '#6b7280' },
];

const PAY_MODES = [
  { id: 'Cash',        icon: '💵' },
  { id: 'UPI',         icon: '📱' },
  { id: 'Credit Card', icon: '💳' },
  { id: 'Debit Card',  icon: '🏦' },
  { id: 'Net Banking', icon: '🌐' },
];

const PAGE_TITLES = {
  dashboard:    'Dashboard',
  transactions: 'Transactions',
  weekly:       'Weekly Report',
  monthly:      'Monthly Report',
  settings:     'Settings',
};

// ─── STATE ───────────────────────────────────────
let state = {
  currentPage:     'dashboard',
  transactions:    [],
  budget:          { monthly: 0 },
  theme:           'dark',
  txViewMode:      'table', // 'table' | 'card'
  pendingDeleteId: null,
  editId:          null,
  chartInstances:  {},
  // filters
  txSearch:    '',
  txWeek:      '',
  txMonth:     '',
  txCategory:  '',
  txPayment:   '',
  // period nav
  weekOffset:  0,
  monthOffset: 0,
};

// ─── PERSISTENCE ─────────────────────────────────
function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    state.transactions = raw ? JSON.parse(raw) : [];
    if (!raw) saveTransactions();
    const budget = localStorage.getItem(BUDGET_KEY);
    state.budget = budget ? JSON.parse(budget) : { monthly: 15000 };
    state.theme = localStorage.getItem(THEME_KEY) || 'dark';
    state.txViewMode = localStorage.getItem(VIEW_KEY) || 'table';
  } catch (e) {
    state.transactions = [];
  }
}
function saveTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.transactions));
}
function saveBudget() {
  localStorage.setItem(BUDGET_KEY, JSON.stringify(state.budget));
}
function saveTheme() {
  localStorage.setItem(THEME_KEY, state.theme);
}

// ─── SAMPLE DATA ─────────────────────────────────
function generateSampleData() {
  const today = new Date();
  const entries = [];
  const cats = CATEGORIES.map(c => c.id);
  const pays = PAY_MODES.map(p => p.id);
  const notes = ['Lunch with team','Grocery run','Weekend outing','Monthly bill','Cab to office','Movie night','Coffee & snacks','Medicine','Electricity bill','New shoes','Flight tickets','Online course','House rent','Misc'];
  let id = Date.now();
  for (let i = 90; i >= 0; i--) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    const count = Math.floor(Math.random() * 4);
    for (let k = 0; k < count; k++) {
      const amt = Math.round((Math.random() * 3000 + 50) * 100) / 100;
      entries.push({
        id: String(id++),
        date: d.toISOString().split('T')[0],
        amount: amt,
        category: cats[Math.floor(Math.random() * cats.length)],
        payment: pays[Math.floor(Math.random() * pays.length)],
        notes: notes[Math.floor(Math.random() * notes.length)],
        createdAt: Date.now(),
      });
    }
  }
  return entries;
}

// ─── HELPERS ─────────────────────────────────────
function fmt(n) {
  return '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtShort(n) {
  if (n >= 100000) return '₹' + (n/100000).toFixed(1) + 'L';
  if (n >= 1000)   return '₹' + (n/1000).toFixed(1) + 'K';
  return '₹' + Math.round(n);
}
function today() { return new Date().toISOString().split('T')[0]; }
function isoDate(d) { return d.toISOString().split('T')[0]; }
function getCatMeta(cat) { return CATEGORIES.find(c => c.id === cat) || { icon: '📌', color: '#6b7280' }; }
function getPayMeta(p) { return PAY_MODES.find(x => x.id === p) || { icon: '💵' }; }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2); }

function getWeekRange(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() - d.getDay() + offset * 7); // Sun
  const start = new Date(d);
  const end = new Date(d); end.setDate(end.getDate() + 6);
  return { start: isoDate(start), end: isoDate(end) };
}
function getMonthRange(offset = 0) {
  const d = new Date();
  const y = d.getFullYear(), m = d.getMonth() + offset;
  const start = new Date(y, m, 1);
  const end   = new Date(y, m + 1, 0);
  return { start: isoDate(start), end: isoDate(end) };
}
function formatWeekLabel(offset = 0) {
  const { start, end } = getWeekRange(offset);
  const s = new Date(start), e = new Date(end);
  const opts = { day: 'numeric', month: 'short' };
  if (offset === 0) return `This Week (${s.toLocaleDateString('en-IN', opts)} – ${e.toLocaleDateString('en-IN', opts)})`;
  if (offset === -1) return `Last Week (${s.toLocaleDateString('en-IN', opts)} – ${e.toLocaleDateString('en-IN', opts)})`;
  return `${s.toLocaleDateString('en-IN', opts)} – ${e.toLocaleDateString('en-IN', opts)}`;
}
function formatMonthLabel(offset = 0) {
  const d = new Date();
  const target = new Date(d.getFullYear(), d.getMonth() + offset, 1);
  return target.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}
function dayLabel(dateStr) {
  return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function filterDate(tx, startDate, endDate) {
  return tx.date >= startDate && tx.date <= endDate;
}
function groupByCategory(txs) {
  const map = {};
  txs.forEach(tx => {
    map[tx.category] = (map[tx.category] || 0) + tx.amount;
  });
  return map;
}
function totalOf(txs) { return txs.reduce((s, t) => s + t.amount, 0); }

function getTodayTxs()   { return state.transactions.filter(t => t.date === today()); }
function getWeekTxs()    { const { start, end } = getWeekRange(0); return state.transactions.filter(t => filterDate(t, start, end)); }
function getMonthTxs()   { const { start, end } = getMonthRange(0); return state.transactions.filter(t => filterDate(t, start, end)); }

// ─── TOAST ───────────────────────────────────────
function makeToastContainer() {
  let c = document.getElementById('toast-container');
  if (!c) { c = document.createElement('div'); c.id = 'toast-container'; c.className = 'toast-container'; document.body.appendChild(c); }
  return c;
}
function showToast(msg, type = 'success') {
  const c = makeToastContainer();
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.innerHTML = `<span class="toast-icon">${type === 'success' ? '✅' : '❌'}</span><span>${msg}</span>`;
  c.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translateX(20px)'; t.style.transition = '0.3s'; setTimeout(() => t.remove(), 300); }, 2500);
}

// ─── CHART.JS LOADER ─────────────────────────────
function loadChartJs(cb) {
  if (window.Chart) { cb(); return; }
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.2/dist/chart.umd.min.js';
  s.onload = cb;
  document.head.appendChild(s);
}

function destroyChart(key) {
  if (state.chartInstances[key]) {
    state.chartInstances[key].destroy();
    delete state.chartInstances[key];
  }
}

// ─── THEME ───────────────────────────────────────
function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme);
  const toggle = document.getElementById('themeToggle');
  if (toggle) toggle.checked = (state.theme === 'dark');
}

// ─── PAGE ROUTER ─────────────────────────────────
function navigate(page) {
  state.currentPage = page;
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.page === page);
  });
  document.getElementById('pageTitle').textContent = PAGE_TITLES[page] || page;
  renderPage(page);
  closeSidebar();
}

function renderPage(page) {
  // destroy lingering charts
  Object.keys(state.chartInstances).forEach(k => destroyChart(k));
  const main = document.getElementById('mainContent');
  switch (page) {
    case 'dashboard':    renderDashboard(main); break;
    case 'transactions': renderTransactions(main); break;
    case 'weekly':       renderWeekly(main); break;
    case 'monthly':      renderMonthly(main); break;
    case 'settings':     renderSettings(main); break;
    default:             renderDashboard(main);
  }
}

// ─── DASHBOARD ───────────────────────────────────
function renderDashboard(el) {
  const todayTxs  = getTodayTxs();
  const weekTxs   = getWeekTxs();
  const monthTxs  = getMonthTxs();
  const todayTotal = totalOf(todayTxs);
  const weekTotal  = totalOf(weekTxs);
  const monthTotal = totalOf(monthTxs);
  const budget     = state.budget.monthly;
  const remaining  = budget - monthTotal;
  const budgetPct  = budget ? Math.min((monthTotal / budget) * 100, 100) : 0;
  const barClass   = budgetPct >= 90 ? 'danger' : budgetPct >= 70 ? 'warning' : '';

  // Top categories this month
  const catMap = groupByCategory(monthTxs);
  const topCats = Object.entries(catMap).sort((a,b) => b[1]-a[1]).slice(0, 5);

  // Recent 7 transactions
  const recent = [...state.transactions].sort((a,b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 7);

  // Days of current week for sparkline
  const { start: wStart, end: wEnd } = getWeekRange(0);
  const weekDays = [];
  for (let d = new Date(wStart); d <= new Date(wEnd); d.setDate(d.getDate() + 1)) {
    weekDays.push(isoDate(new Date(d)));
  }
  const weekDayTotals = weekDays.map(d => totalOf(state.transactions.filter(t => t.date === d)));

  el.innerHTML = `
    <div class="stats-grid">
      <div class="stat-card accent">
        <div class="stat-label">Today</div>
        <div class="stat-value">${fmtShort(todayTotal)}</div>
        <div class="stat-sub">${todayTxs.length} transaction${todayTxs.length !== 1 ? 's' : ''}</div>
        <div class="stat-icon">📅</div>
      </div>
      <div class="stat-card success">
        <div class="stat-label">This Week</div>
        <div class="stat-value">${fmtShort(weekTotal)}</div>
        <div class="stat-sub">${weekTxs.length} transactions</div>
        <div class="stat-icon">📊</div>
      </div>
      <div class="stat-card warning">
        <div class="stat-label">This Month</div>
        <div class="stat-value">${fmtShort(monthTotal)}</div>
        <div class="stat-sub">${monthTxs.length} transactions</div>
        <div class="stat-icon">📆</div>
      </div>
      <div class="stat-card ${remaining < 0 ? 'danger' : 'accent'}">
        <div class="stat-label">Budget Remaining</div>
        <div class="stat-value ${remaining < 0 ? 'text-danger' : ''}">${budget ? fmtShort(Math.abs(remaining)) : '—'}</div>
        <div class="stat-sub">${budget ? (remaining < 0 ? '⚠️ Over budget!' : `of ${fmtShort(budget)} budget`) : 'No budget set'}</div>
        <div class="stat-icon">🎯</div>
      </div>
    </div>

    ${budget && remaining < 0 ? `<div class="overspend-warning">⚠️ You've exceeded your monthly budget by ${fmt(Math.abs(remaining))}!</div>` : ''}

    ${budget ? `
    <div class="card mb-2">
      <div class="section-header"><div class="section-title">Monthly Budget Progress</div><span class="text-sm text-muted">${budgetPct.toFixed(0)}% used</span></div>
      <div class="budget-bar-bg"><div class="budget-bar ${barClass}" style="width:${budgetPct}%"></div></div>
      <div class="budget-labels"><span>${fmt(monthTotal)} spent</span><span>${fmt(budget)} budget</span></div>
    </div>` : ''}

    <div class="col-7-5">
      <div class="card">
        <div class="section-header">
          <div class="section-title">This Week's Daily Spending</div>
        </div>
        <div class="chart-container" style="height:200px"><canvas id="dashWeekChart"></canvas></div>
      </div>
      <div class="card">
        <div class="section-header">
          <div class="section-title">Top Categories</div>
          <span class="section-badge">This Month</span>
        </div>
        ${topCats.length ? topCats.map(([ cat, amt ], i) => {
          const meta = getCatMeta(cat);
          return `<div class="top-cat-card">
            <div class="top-cat-rank">#${i+1}</div>
            <div class="top-cat-icon" style="background:${meta.color}22">${meta.icon}</div>
            <div class="top-cat-info">
              <div class="top-cat-name">${cat}</div>
              <div class="top-cat-count">${monthTxs.filter(t=>t.category===cat).length} transactions</div>
            </div>
            <div class="top-cat-amount">${fmtShort(amt)}</div>
          </div>`;
        }).join('') : '<div class="empty-state" style="padding:1rem"><p>No spending this month</p></div>'}
      </div>
    </div>

    <div class="two-col mt-2">
      <div class="card">
        <div class="section-header">
          <div class="section-title">Category Breakdown</div>
          <span class="section-badge">This Month</span>
        </div>
        ${renderCategoryBreakdown(monthTxs, monthTotal)}
      </div>
      <div class="card">
        <div class="section-header">
          <div class="section-title">Recent Transactions</div>
          <a href="#" class="text-sm" style="color:var(--accent)" onclick="navigate('transactions');return false">View all →</a>
        </div>
        <div class="recent-list">
          ${recent.length ? recent.map(tx => {
            const m = getCatMeta(tx.category);
            return `<div class="recent-item">
              <div class="recent-item-icon" style="background:${m.color}22">${m.icon}</div>
              <div class="recent-item-info">
                <div class="recent-item-cat">${tx.category}</div>
                <div class="recent-item-meta">${tx.notes || 'No note'} · ${dayLabel(tx.date)}</div>
              </div>
              <div class="recent-item-amount">${fmt(tx.amount)}</div>
            </div>`;
          }).join('') : '<div class="empty-state" style="padding:1rem"><p>No recent transactions</p></div>'}
        </div>
      </div>
    </div>
  `;

  loadChartJs(() => {
    const ctx = document.getElementById('dashWeekChart');
    if (!ctx) return;
    const isDark = state.theme === 'dark';
    const labels = weekDays.map((d,i) => ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][i]);
    destroyChart('dashWeek');
    state.chartInstances['dashWeek'] = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Spent',
          data: weekDayTotals,
          backgroundColor: weekDayTotals.map((v, i) => weekDays[i] === today() ? '#6c63ff' : 'rgba(108,99,255,0.4)'),
          borderRadius: 6,
          borderSkipped: false,
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => `₹${ctx.parsed.y.toLocaleString('en-IN')}` } } },
        scales: {
          x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: isDark ? '#8892b0' : '#475569' } },
          y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: isDark ? '#8892b0' : '#475569', callback: v => fmtShort(v) }, beginAtZero: true }
        }
      }
    });
  });
}

// ─── CATEGORY BREAKDOWN HELPER ───────────────────
function renderCategoryBreakdown(txs, total) {
  const catMap = groupByCategory(txs);
  const sorted = Object.entries(catMap).sort((a,b) => b[1]-a[1]);
  if (!sorted.length) return '<div class="empty-state" style="padding:1rem"><p>No data</p></div>';
  return `<div class="cat-breakdown">${sorted.map(([cat, amt]) => {
    const m = getCatMeta(cat);
    const pct = total ? (amt / total * 100) : 0;
    return `<div class="cat-row">
      <div class="cat-row-label">${m.icon} <span>${cat}</span></div>
      <div class="cat-row-bar-bg"><div class="cat-row-bar" style="width:${pct}%;background:${m.color}"></div></div>
      <div class="cat-row-amount">${fmtShort(amt)}</div>
      <div class="cat-row-pct">${pct.toFixed(0)}%</div>
    </div>`;
  }).join('')}</div>`;
}

// ─── TRANSACTIONS ─────────────────────────────────
function renderTransactions(el) {
  const filtered = getFilteredTransactions();
  const total = totalOf(filtered);

  el.innerHTML = `
    <div class="section-header mb-2">
      <div>
        <div class="section-title" style="font-size:1.1rem">All Transactions</div>
        <div class="text-sm text-secondary mt-1">${filtered.length} result${filtered.length !== 1 ? 's' : ''} · ${fmt(total)} total</div>
      </div>
      <div class="flex gap-1">
        <button class="btn btn-ghost btn-sm" id="exportCsvBtn">📥 Export CSV</button>
        <button class="btn btn-ghost btn-sm" id="viewToggleBtn">${state.txViewMode === 'table' ? '🃏 Card View' : '📋 Table View'}</button>
        <button class="btn btn-primary btn-sm" id="txAddBtn">+ Add</button>
      </div>
    </div>

    <div class="filter-bar">
      <div class="search-box">
        <span class="search-icon">🔍</span>
        <input type="search" id="txSearch" placeholder="Search notes or category…" value="${state.txSearch}" />
      </div>
      <select class="filter-select" id="filterWeek">
        <option value="">All Time</option>
        <option value="thisWeek" ${state.txWeek === 'thisWeek' ? 'selected' : ''}>This Week</option>
        <option value="lastWeek" ${state.txWeek === 'lastWeek' ? 'selected' : ''}>Last Week</option>
        <option value="thisMonth" ${state.txWeek === 'thisMonth' ? 'selected' : ''}>This Month</option>
        <option value="last30" ${state.txWeek === 'last30' ? 'selected' : ''}>Last 30 Days</option>
        <option value="last90" ${state.txWeek === 'last90' ? 'selected' : ''}>Last 90 Days</option>
      </select>
      <select class="filter-select" id="filterCat">
        <option value="">All Categories</option>
        ${CATEGORIES.map(c => `<option value="${c.id}" ${state.txCategory === c.id ? 'selected' : ''}>${c.icon} ${c.id}</option>`).join('')}
      </select>
      <select class="filter-select" id="filterPay">
        <option value="">All Payment Modes</option>
        ${PAY_MODES.map(p => `<option value="${p.id}" ${state.txPayment === p.id ? 'selected' : ''}>${p.icon} ${p.id}</option>`).join('')}
      </select>
    </div>

    <div class="tx-table-wrapper">
      ${filtered.length ? `
      <div class="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Category</th>
              <th>Amount</th>
              <th>Payment</th>
              <th>Notes</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map(tx => renderTableRow(tx)).join('')}
          </tbody>
        </table>
      </div>` : ''}
      ${filtered.length === 0 ? `<div class="card"><div class="empty-state"><div class="empty-icon">🔍</div><p>No transactions match your filters.</p></div></div>` : ''}
    </div>

    <!-- Card view (shown on mobile or when toggled) -->
    <div class="tx-cards" id="txCards">
      ${filtered.map(tx => renderTxCard(tx)).join('')}
      ${filtered.length === 0 ? `<div class="card"><div class="empty-state"><div class="empty-icon">🔍</div><p>No transactions match your filters.</p></div></div>` : ''}
    </div>
  `;

  if (state.txViewMode === 'card') {
    const tw = el.querySelector('.tx-table-wrapper');
    const tc = el.querySelector('#txCards');
    if (tw) tw.style.display = 'none';
    if (tc) tc.style.display = 'flex';
  }

  // Events
  el.querySelector('#txAddBtn')?.addEventListener('click', () => openModal());
  el.querySelector('#viewToggleBtn')?.addEventListener('click', () => {
    state.txViewMode = state.txViewMode === 'table' ? 'card' : 'table';
    localStorage.setItem(VIEW_KEY, state.txViewMode);
    renderTransactions(el);
  });
  el.querySelector('#exportCsvBtn')?.addEventListener('click', exportCSV);
  el.querySelector('#txSearch')?.addEventListener('input', e => { state.txSearch = e.target.value; renderTransactions(el); });
  el.querySelector('#filterWeek')?.addEventListener('change', e => { state.txWeek = e.target.value; renderTransactions(el); });
  el.querySelector('#filterCat')?.addEventListener('change', e => { state.txCategory = e.target.value; renderTransactions(el); });
  el.querySelector('#filterPay')?.addEventListener('change', e => { state.txPayment = e.target.value; renderTransactions(el); });

  // Row actions
  el.querySelectorAll('.edit-btn').forEach(btn => btn.addEventListener('click', () => openModal(btn.dataset.id)));
  el.querySelectorAll('.del-btn').forEach(btn => btn.addEventListener('click', () => openDeleteModal(btn.dataset.id)));
}

function renderTableRow(tx) {
  const m = getCatMeta(tx.category);
  return `<tr>
    <td>${dayLabel(tx.date)}</td>
    <td><span class="cat-badge" style="background:${m.color}22;color:${m.color}">${m.icon} ${tx.category}</span></td>
    <td class="amount-cell">${fmt(tx.amount)}</td>
    <td><span class="pay-badge">${getPayMeta(tx.payment).icon} ${tx.payment}</span></td>
    <td class="note-cell">${tx.notes || '—'}</td>
    <td><div class="action-cell">
      <button class="btn btn-ghost btn-icon btn-sm edit-btn" data-id="${tx.id}" title="Edit">✏️</button>
      <button class="btn btn-ghost btn-icon btn-sm del-btn" data-id="${tx.id}" title="Delete" style="color:var(--danger)">🗑️</button>
    </div></td>
  </tr>`;
}

function renderTxCard(tx) {
  const m = getCatMeta(tx.category);
  return `<div class="tx-card">
    <div class="tx-card-icon" style="background:${m.color}22">${m.icon}</div>
    <div class="tx-card-info">
      <div class="tx-card-cat">${tx.category}</div>
      <div class="tx-card-meta">${getPayMeta(tx.payment).icon} ${tx.payment} · ${tx.notes || 'No note'}</div>
      <div class="tx-card-actions">
        <button class="btn btn-ghost btn-sm edit-btn" data-id="${tx.id}">✏️ Edit</button>
        <button class="btn btn-ghost btn-sm del-btn" data-id="${tx.id}" style="color:var(--danger)">🗑️</button>
      </div>
    </div>
    <div class="tx-card-right">
      <div class="tx-card-amount">${fmt(tx.amount)}</div>
      <div class="tx-card-date">${dayLabel(tx.date)}</div>
    </div>
  </div>`;
}

function getFilteredTransactions() {
  let txs = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  if (state.txSearch) {
    const q = state.txSearch.toLowerCase();
    txs = txs.filter(t => t.notes?.toLowerCase().includes(q) || t.category.toLowerCase().includes(q));
  }
  if (state.txWeek) {
    const now = new Date();
    if (state.txWeek === 'thisWeek')  { const { start, end } = getWeekRange(0);  txs = txs.filter(t => filterDate(t, start, end)); }
    if (state.txWeek === 'lastWeek')  { const { start, end } = getWeekRange(-1); txs = txs.filter(t => filterDate(t, start, end)); }
    if (state.txWeek === 'thisMonth') { const { start, end } = getMonthRange(0); txs = txs.filter(t => filterDate(t, start, end)); }
    if (state.txWeek === 'last30')    { const s = isoDate(new Date(now.setDate(now.getDate()-30))); txs = txs.filter(t => t.date >= s); }
    if (state.txWeek === 'last90')    { const s = isoDate(new Date(new Date().setDate(new Date().getDate()-90))); txs = txs.filter(t => t.date >= s); }
  }
  if (state.txCategory) txs = txs.filter(t => t.category === state.txCategory);
  if (state.txPayment)  txs = txs.filter(t => t.payment  === state.txPayment);
  return txs;
}

// ─── WEEKLY REPORT ────────────────────────────────
function renderWeekly(el) {
  const { start, end } = getWeekRange(state.weekOffset);
  const weekTxs = state.transactions.filter(t => filterDate(t, start, end));
  const weekTotal = totalOf(weekTxs);
  const prevRange = getWeekRange(state.weekOffset - 1);
  const prevTotal = totalOf(state.transactions.filter(t => filterDate(t, prevRange.start, prevRange.end)));
  const diff      = weekTotal - prevTotal;
  const diffPct   = prevTotal ? (diff / prevTotal * 100).toFixed(1) : null;

  // Per day breakdown
  const days = [];
  for (let d = new Date(start); d <= new Date(end); d.setDate(d.getDate() + 1)) {
    const ds = isoDate(new Date(d));
    days.push({ date: ds, label: new Date(ds).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }), total: totalOf(weekTxs.filter(t => t.date === ds)) });
  }

  el.innerHTML = `
    <div class="period-nav">
      <button id="weekPrev" aria-label="Previous week">◀</button>
      <div class="period-label">${formatWeekLabel(state.weekOffset)}</div>
      <button id="weekNext" aria-label="Next week" ${state.weekOffset === 0 ? 'disabled style="opacity:0.4"' : ''}>▶</button>
    </div>

    <div class="stats-grid" style="margin-bottom:1.25rem">
      <div class="stat-card accent">
        <div class="stat-label">Total This Week</div>
        <div class="stat-value">${fmtShort(weekTotal)}</div>
        <div class="stat-sub">${weekTxs.length} transactions</div>
      </div>
      <div class="stat-card ${diff > 0 ? 'danger' : 'success'}">
        <div class="stat-label">vs Last Week</div>
        <div class="stat-value ${diff > 0 ? 'text-danger' : 'text-success'}">${diff > 0 ? '+' : ''}${fmtShort(Math.abs(diff))}</div>
        <div class="stat-sub">${diffPct !== null ? `${diff > 0 ? '▲' : '▼'} ${Math.abs(diffPct)}%` : 'No prior data'}</div>
      </div>
      <div class="stat-card warning">
        <div class="stat-label">Daily Average</div>
        <div class="stat-value">${fmtShort(days.filter(d=>d.total>0).length ? weekTotal / days.filter(d=>d.total>0).length : 0)}</div>
        <div class="stat-sub">${days.filter(d=>d.total>0).length} active day${days.filter(d=>d.total>0).length !== 1 ? 's' : ''}</div>
      </div>
    </div>

    <div class="col-7-5">
      <div class="card">
        <div class="section-header"><div class="section-title">Daily Spending</div></div>
        <div class="chart-container" style="height:240px"><canvas id="weekDailyChart"></canvas></div>
      </div>
      <div class="card">
        <div class="section-header"><div class="section-title">Category Split</div></div>
        <div class="chart-container" style="height:240px"><canvas id="weekPieChart"></canvas></div>
      </div>
    </div>

    <div class="two-col mt-2">
      <div class="card">
        <div class="section-header"><div class="section-title">Category Breakdown</div></div>
        ${renderCategoryBreakdown(weekTxs, weekTotal)}
      </div>
      <div class="card">
        <div class="section-header"><div class="section-title">Day-by-Day</div></div>
        <div style="display:flex;flex-direction:column;gap:0.5rem">
          ${days.map(d => `<div class="recent-item" style="justify-content:space-between">
            <span style="font-weight:600;font-size:0.88rem">${d.label}</span>
            <span style="font-weight:700">${d.total ? fmt(d.total) : '<span style="color:var(--text-muted)">—</span>'}</span>
          </div>`).join('')}
        </div>
      </div>
    </div>
  `;

  el.querySelector('#weekPrev').addEventListener('click', () => { state.weekOffset--; renderWeekly(el); });
  el.querySelector('#weekNext').addEventListener('click', () => { if (state.weekOffset < 0) { state.weekOffset++; renderWeekly(el); } });

  loadChartJs(() => {
    const isDark = state.theme === 'dark';
    const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    const tickColor = isDark ? '#8892b0' : '#475569';

    const dailyCtx = document.getElementById('weekDailyChart');
    if (dailyCtx) {
      destroyChart('weekDaily');
      state.chartInstances['weekDaily'] = new Chart(dailyCtx, {
        type: 'bar',
        data: {
          labels: days.map(d => d.label),
          datasets: [{ label: 'Spent', data: days.map(d => d.total), backgroundColor: 'rgba(108,99,255,0.55)', borderColor: '#6c63ff', borderWidth: 2, borderRadius: 6, borderSkipped: false }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `₹${c.parsed.y.toLocaleString('en-IN')}` } } }, scales: { x: { grid: { color: gridColor }, ticks: { color: tickColor } }, y: { grid: { color: gridColor }, ticks: { color: tickColor, callback: v => fmtShort(v) }, beginAtZero: true } } }
      });
    }

    const pieCtx = document.getElementById('weekPieChart');
    const catMap = groupByCategory(weekTxs);
    const pieLabels = Object.keys(catMap);
    const pieData   = pieLabels.map(k => catMap[k]);
    const pieColors = pieLabels.map(k => getCatMeta(k).color);
    if (pieCtx && pieLabels.length) {
      destroyChart('weekPie');
      state.chartInstances['weekPie'] = new Chart(pieCtx, {
        type: 'doughnut',
        data: { labels: pieLabels, datasets: [{ data: pieData, backgroundColor: pieColors, borderWidth: 2, borderColor: isDark ? '#1c2030' : '#fff' }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { color: tickColor, font: { size: 11 }, padding: 12 } }, tooltip: { callbacks: { label: c => ` ₹${c.parsed.toLocaleString('en-IN')}` } } }, cutout: '60%' }
      });
    } else if (pieCtx && !pieLabels.length) {
      pieCtx.closest('.card').innerHTML += '<div class="empty-state" style="padding:1rem"><p>No data this week</p></div>';
    }
  });
}

// ─── MONTHLY REPORT ───────────────────────────────
function renderMonthly(el) {
  const { start, end } = getMonthRange(state.monthOffset);
  const monthTxs  = state.transactions.filter(t => filterDate(t, start, end));
  const monthTotal = totalOf(monthTxs);
  const prevRange  = getMonthRange(state.monthOffset - 1);
  const prevTotal  = totalOf(state.transactions.filter(t => filterDate(t, prevRange.start, prevRange.end)));
  const diff = monthTotal - prevTotal;

  // Build weekly buckets within month
  const weeks = buildMonthlyWeeks(start, end, monthTxs);

  // Last 6 months trend
  const trendMonths = Array.from({ length: 6 }, (_, i) => state.monthOffset - 5 + i);
  const trendData = trendMonths.map(mo => {
    const r = getMonthRange(mo);
    return totalOf(state.transactions.filter(t => filterDate(t, r.start, r.end)));
  });
  const trendLabels = trendMonths.map(mo => {
    const d = new Date(); d.setMonth(d.getMonth() + mo);
    return d.toLocaleDateString('en-IN', { month: 'short' });
  });

  el.innerHTML = `
    <div class="period-nav">
      <button id="monthPrev">◀</button>
      <div class="period-label">${formatMonthLabel(state.monthOffset)}</div>
      <button id="monthNext" ${state.monthOffset === 0 ? 'disabled style="opacity:0.4"' : ''}>▶</button>
    </div>

    <div class="stats-grid" style="margin-bottom:1.25rem">
      <div class="stat-card accent">
        <div class="stat-label">Total Spent</div>
        <div class="stat-value">${fmtShort(monthTotal)}</div>
        <div class="stat-sub">${monthTxs.length} transactions</div>
      </div>
      <div class="stat-card ${diff > 0 ? 'danger' : 'success'}">
        <div class="stat-label">vs Last Month</div>
        <div class="stat-value ${diff > 0 ? 'text-danger' : 'text-success'}">${diff > 0 ? '+' : ''}${fmtShort(Math.abs(diff))}</div>
        <div class="stat-sub">${prevTotal ? `${diff > 0 ? '▲' : '▼'} ${Math.abs((diff/prevTotal)*100).toFixed(1)}%` : 'No prior data'}</div>
      </div>
      <div class="stat-card warning">
        <div class="stat-label">Daily Average</div>
        <div class="stat-value">${fmtShort(monthTxs.length ? monthTotal / new Set(monthTxs.map(t=>t.date)).size : 0)}</div>
        <div class="stat-sub">${new Set(monthTxs.map(t=>t.date)).size} active days</div>
      </div>
      ${state.budget.monthly && state.monthOffset === 0 ? `<div class="stat-card ${monthTotal > state.budget.monthly ? 'danger' : 'success'}">
        <div class="stat-label">Budget Status</div>
        <div class="stat-value ${monthTotal > state.budget.monthly ? 'text-danger' : 'text-success'}">${fmtShort(Math.abs(state.budget.monthly - monthTotal))}</div>
        <div class="stat-sub">${monthTotal > state.budget.monthly ? 'Over budget' : 'Remaining'}</div>
      </div>` : ''}
    </div>

    <div class="col-7-5">
      <div class="card">
        <div class="section-header"><div class="section-title">6-Month Spending Trend</div></div>
        <div class="chart-container" style="height:240px"><canvas id="trendChart"></canvas></div>
      </div>
      <div class="card">
        <div class="section-header"><div class="section-title">Categories</div></div>
        <div class="chart-container" style="height:240px"><canvas id="monthPieChart"></canvas></div>
      </div>
    </div>

    <div class="two-col mt-2">
      <div class="card">
        <div class="section-header"><div class="section-title">Weekly Breakdown</div></div>
        <div class="chart-container" style="height:200px"><canvas id="monthWeekChart"></canvas></div>
      </div>
      <div class="card">
        <div class="section-header"><div class="section-title">Category Breakdown</div></div>
        ${renderCategoryBreakdown(monthTxs, monthTotal)}
      </div>
    </div>
  `;

  el.querySelector('#monthPrev').addEventListener('click', () => { state.monthOffset--; renderMonthly(el); });
  el.querySelector('#monthNext').addEventListener('click', () => { if (state.monthOffset < 0) { state.monthOffset++; renderMonthly(el); } });

  loadChartJs(() => {
    const isDark = state.theme === 'dark';
    const gc = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    const tc = isDark ? '#8892b0' : '#475569';

    // Trend line chart
    const trendCtx = document.getElementById('trendChart');
    if (trendCtx) {
      destroyChart('trend');
      state.chartInstances['trend'] = new Chart(trendCtx, {
        type: 'line',
        data: {
          labels: trendLabels,
          datasets: [{
            label: 'Spent', data: trendData,
            borderColor: '#6c63ff', backgroundColor: 'rgba(108,99,255,0.12)',
            tension: 0.4, fill: true, pointBackgroundColor: '#6c63ff', pointRadius: 4,
          }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `₹${c.parsed.y.toLocaleString('en-IN')}` } } }, scales: { x: { grid: { color: gc }, ticks: { color: tc } }, y: { grid: { color: gc }, ticks: { color: tc, callback: v => fmtShort(v) }, beginAtZero: true } } }
      });
    }

    // Monthly pie
    const pieCtx = document.getElementById('monthPieChart');
    const catMap  = groupByCategory(monthTxs);
    const pLabels = Object.keys(catMap);
    const pData   = pLabels.map(k => catMap[k]);
    const pColors = pLabels.map(k => getCatMeta(k).color);
    if (pieCtx && pLabels.length) {
      destroyChart('monthPie');
      state.chartInstances['monthPie'] = new Chart(pieCtx, {
        type: 'doughnut',
        data: { labels: pLabels, datasets: [{ data: pData, backgroundColor: pColors, borderWidth: 2, borderColor: isDark ? '#1c2030' : '#fff' }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { color: tc, font: { size: 11 }, padding: 10 } }, tooltip: { callbacks: { label: c => ` ₹${c.parsed.toLocaleString('en-IN')}` } } }, cutout: '60%' }
      });
    }

    // Monthly weekly bar
    const wkCtx = document.getElementById('monthWeekChart');
    if (wkCtx && weeks.length) {
      destroyChart('monthWeek');
      state.chartInstances['monthWeek'] = new Chart(wkCtx, {
        type: 'bar',
        data: { labels: weeks.map(w => w.label), datasets: [{ label: 'Spent', data: weeks.map(w => w.total), backgroundColor: 'rgba(245,166,35,0.6)', borderColor: '#f5a623', borderWidth: 2, borderRadius: 6, borderSkipped: false }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `₹${c.parsed.y.toLocaleString('en-IN')}` } } }, scales: { x: { grid: { color: gc }, ticks: { color: tc } }, y: { grid: { color: gc }, ticks: { color: tc, callback: v => fmtShort(v) }, beginAtZero: true } } }
      });
    }
  });
}

function buildMonthlyWeeks(start, end, txs) {
  const weeks = [];
  let cur = new Date(start);
  let wk = 1;
  while (cur <= new Date(end)) {
    const wStart = isoDate(new Date(cur));
    cur.setDate(cur.getDate() + 6);
    const wEnd = isoDate(new Date(Math.min(cur, new Date(end))));
    weeks.push({ label: `Wk ${wk}`, total: totalOf(txs.filter(t => filterDate(t, wStart, wEnd))) });
    cur.setDate(cur.getDate() + 1);
    wk++;
  }
  return weeks;
}

// ─── SETTINGS ─────────────────────────────────────
function renderSettings(el) {
  el.innerHTML = `
    <div class="settings-section">
      <h3>Budget</h3>
      <div class="setting-item">
        <div>
          <div class="setting-label">Monthly Budget</div>
          <div class="setting-desc">Set your spending limit for each month</div>
        </div>
        <div class="setting-input">
          <span class="rupee-prefix">₹</span>
          <input type="number" id="budgetInput" value="${state.budget.monthly || ''}" placeholder="e.g. 20000" style="width:130px;" min="0" step="100" />
          <button class="btn btn-primary btn-sm" id="saveBudgetBtn">Save</button>
        </div>
      </div>
    </div>

    <div class="settings-section">
      <h3>Appearance</h3>
      <div class="setting-item">
        <div>
          <div class="setting-label">Dark Mode</div>
          <div class="setting-desc">Toggle between light and dark theme</div>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="settingsThemeToggle" ${state.theme === 'dark' ? 'checked' : ''} />
          <span class="toggle-slider"></span>
        </label>
      </div>
    </div>

    <div class="settings-section">
      <h3>Data</h3>
      <div class="setting-item">
        <div>
          <div class="setting-label">Export Transactions</div>
          <div class="setting-desc">Download all your transactions as a CSV file</div>
        </div>
        <button class="btn btn-ghost btn-sm" id="settingsExportBtn">📥 Export CSV</button>
      </div>
      <div class="setting-item">
        <div>
          <div class="setting-label">Clear All Data</div>
          <div class="setting-desc">Permanently delete all transactions and reset your logs</div>
        </div>
        <button class="btn btn-danger btn-sm" id="resetDataBtn">🗑️ Clear All</button>
      </div>
      <div class="setting-item">
        <div>
          <div class="setting-label">Total Transactions</div>
          <div class="setting-desc">Stored in browser localStorage</div>
        </div>
        <span class="section-badge">${state.transactions.length} transactions</span>
      </div>
    </div>

    <div class="settings-section">
      <h3>About</h3>
      <div class="card" style="padding:1.25rem">
        <div style="font-weight:700;font-size:1rem;margin-bottom:0.4rem">💸 MoneyLogger</div>
        <div class="text-secondary text-sm">A clean, privacy-first expense tracker. All data is stored locally in your browser — no account, no cloud, no tracking.</div>
      </div>
    </div>
  `;

  el.querySelector('#saveBudgetBtn').addEventListener('click', () => {
    const val = parseFloat(el.querySelector('#budgetInput').value);
    state.budget.monthly = isNaN(val) ? 0 : val;
    saveBudget();
    showToast('Budget saved!');
  });
  el.querySelector('#settingsThemeToggle').addEventListener('change', e => {
    state.theme = e.target.checked ? 'dark' : 'light';
    saveTheme(); applyTheme();
    const sidebar = document.getElementById('themeToggle');
    if (sidebar) sidebar.checked = e.target.checked;
  });
  el.querySelector('#settingsExportBtn').addEventListener('click', exportCSV);
  el.querySelector('#resetDataBtn').addEventListener('click', () => {
    if (confirm('Permanently delete all your transaction data? This cannot be undone.')) {
      state.transactions = [];
      saveTransactions();
      showToast('All data cleared');
      navigate('dashboard');
    }
  });
}

// ─── EXPORT CSV ───────────────────────────────────
function exportCSV() {
  const headers = ['Date','Category','Amount (₹)','Payment Mode','Notes'];
  const rows = state.transactions
    .sort((a,b) => b.date.localeCompare(a.date))
    .map(t => [t.date, t.category, t.amount.toFixed(2), t.payment, `"${(t.notes||'').replace(/"/g, '""')}"`]);
  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url  = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `moneylogger_${today()}.csv`; a.click();
  URL.revokeObjectURL(url);
  showToast('CSV exported!');
}

// ─── MODAL (Add / Edit) ───────────────────────────
function openModal(id = null) {
  state.editId = id;
  const form   = document.getElementById('expenseForm');
  const title  = document.getElementById('modalTitle');
  const overlay = document.getElementById('modalOverlay');

  form.reset();
  document.getElementById('editId').value = '';

  if (id) {
    const tx = state.transactions.find(t => t.id === id);
    if (!tx) return;
    title.textContent = 'Edit Expense';
    document.getElementById('editId').value = tx.id;
    document.getElementById('expDate').value     = tx.date;
    document.getElementById('expAmount').value   = tx.amount;
    document.getElementById('expCategory').value = tx.category;
    document.getElementById('expPayment').value  = tx.payment;
    document.getElementById('expNotes').value    = tx.notes || '';
  } else {
    title.textContent = 'Add Expense';
    document.getElementById('expDate').value = today();
  }
  overlay.classList.add('open');
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('open');
  state.editId = null;
}

function saveExpense(e) {
  e.preventDefault();
  const id   = document.getElementById('editId').value;
  const date = document.getElementById('expDate').value;
  const amt  = parseFloat(document.getElementById('expAmount').value);
  const cat  = document.getElementById('expCategory').value;
  const pay  = document.getElementById('expPayment').value;
  const note = document.getElementById('expNotes').value.trim();

  if (!date || isNaN(amt) || amt <= 0 || !cat || !pay) {
    showToast('Please fill in all required fields.', 'error'); return;
  }

  if (id) {
    const idx = state.transactions.findIndex(t => t.id === id);
    if (idx >= 0) {
      state.transactions[idx] = { ...state.transactions[idx], date, amount: amt, category: cat, payment: pay, notes: note };
      showToast('Transaction updated!');
    }
  } else {
    state.transactions.push({ id: uid(), date, amount: amt, category: cat, payment: pay, notes: note, createdAt: Date.now() });
    showToast('Expense added!');
  }
  saveTransactions();
  closeModal();
  renderPage(state.currentPage);
}

// ─── DELETE MODAL ─────────────────────────────────
function openDeleteModal(id) {
  state.pendingDeleteId = id;
  document.getElementById('deleteOverlay').classList.add('open');
}
function closeDeleteModal() {
  state.pendingDeleteId = null;
  document.getElementById('deleteOverlay').classList.remove('open');
}
function confirmDelete() {
  if (!state.pendingDeleteId) return;
  state.transactions = state.transactions.filter(t => t.id !== state.pendingDeleteId);
  saveTransactions();
  closeDeleteModal();
  showToast('Transaction deleted.');
  renderPage(state.currentPage);
}

// ─── SIDEBAR ─────────────────────────────────────
function openSidebar() {
  document.getElementById('sidebar').classList.add('open');
  let overlay = document.getElementById('sidebarOverlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'sidebarOverlay'; overlay.className = 'sidebar-overlay';
    overlay.addEventListener('click', closeSidebar);
    document.body.appendChild(overlay);
  }
  overlay.classList.add('open');
}
function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarOverlay')?.classList.remove('open');
}

// ─── INIT ─────────────────────────────────────────
function init() {
  loadData();
  applyTheme();

  // Nav
  document.querySelectorAll('.nav-item').forEach(el => {
    el.addEventListener('click', e => { e.preventDefault(); navigate(el.dataset.page); });
  });

  // Theme toggle (sidebar)
  document.getElementById('themeToggle').addEventListener('change', e => {
    state.theme = e.target.checked ? 'dark' : 'light';
    saveTheme(); applyTheme();
  });

  // Hamburger / sidebar
  document.getElementById('hamburger').addEventListener('click', openSidebar);
  document.getElementById('sidebarClose').addEventListener('click', closeSidebar);

  // Quick add buttons
  document.getElementById('topQuickAdd').addEventListener('click', () => openModal());
  document.getElementById('fab').addEventListener('click', () => openModal());

  // Expense modal
  document.getElementById('expenseForm').addEventListener('submit', saveExpense);
  document.getElementById('modalClose').addEventListener('click', closeModal);
  document.getElementById('cancelModal').addEventListener('click', closeModal);
  document.getElementById('modalOverlay').addEventListener('click', e => { if (e.target === document.getElementById('modalOverlay')) closeModal(); });

  // Delete modal
  document.getElementById('deleteClose').addEventListener('click', closeDeleteModal);
  document.getElementById('deleteCancelBtn').addEventListener('click', closeDeleteModal);
  document.getElementById('deleteConfirmBtn').addEventListener('click', confirmDelete);
  document.getElementById('deleteOverlay').addEventListener('click', e => { if (e.target === document.getElementById('deleteOverlay')) closeDeleteModal(); });

  // Initial page
  navigate('dashboard');
}

document.addEventListener('DOMContentLoaded', init);
