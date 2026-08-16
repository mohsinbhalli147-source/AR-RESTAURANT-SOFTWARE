async function loadExpenses() {
  const el = document.getElementById('page-expenses');
  el.innerHTML = `
    <div class="page-header">
      <div><div class="page-title">Expenses</div><div class="page-subtitle">Track all restaurant expenses</div></div>
      <button class="btn btn-primary" onclick="editExpense(null)">+ Add Expense</button>
    </div>
    <div style="display:flex;gap:10px;margin-bottom:16px;align-items:center;flex-wrap:wrap">
      <select class="form-control" id="exp-filter-type" onchange="filterExpenses()" style="width:140px">
        <option value="today">Today</option>
        <option value="month">This Month</option>
        <option value="all">All Time</option>
      </select>
      <input class="form-control" type="date" id="exp-filter-date" value="${today()}" onchange="filterExpenses()" style="width:160px">
    </div>
    <div id="exp-stats" style="margin-bottom:16px"></div>
    <div class="card">
      <div id="expenses-list">Loading...</div>
    </div>
  `;
  filterExpenses();
}

async function filterExpenses() {
  const type = document.getElementById('exp-filter-type')?.value;
  const date = document.getElementById('exp-filter-date')?.value;
  
  let filters = {};
  if (type === 'today') filters.date = date || today();
  else if (type === 'month') filters.month = (date || today()).substring(0, 7);
  
  const expenses = await window.api.getExpenses(filters);
  renderExpenses(expenses);
}

function renderExpenses(expenses) {
  const el = document.getElementById('expenses-list');
  const statsEl = document.getElementById('exp-stats');
  if (!el) return;
  
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const byCategory = {};
  expenses.forEach(e => { byCategory[e.category] = (byCategory[e.category] || 0) + e.amount; });
  
  if (statsEl) {
    statsEl.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card">
          <span class="stat-icon">💸</span>
          <span class="stat-label">Total Expenses</span>
          <span class="stat-value text-red">${currency(total)}</span>
          <span class="stat-sub">${expenses.length} records</span>
        </div>
        ${Object.entries(byCategory).slice(0,3).map(([cat, amt]) => `
          <div class="stat-card">
            <span class="stat-icon">📌</span>
            <span class="stat-label">${cat}</span>
            <span class="stat-value" style="font-size:18px">${currency(amt)}</span>
          </div>`).join('')}
      </div>`;
  }
  
  if (expenses.length === 0) {
    el.innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-muted)">No expenses found</div>';
    return;
  }
  
  el.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Amount</th><th>Actions</th></tr></thead>
        <tbody>
          ${expenses.map(e => `
            <tr>
              <td style="color:var(--text-muted);font-size:12px">${formatDate(e.date)}</td>
              <td><span class="badge badge-orange">${e.category}</span></td>
              <td>${e.description || '—'}</td>
              <td class="font-mono text-red fw-700">${currency(e.amount)}</td>
              <td>
                <div style="display:flex;gap:4px">
                  <button class="btn btn-secondary btn-sm" onclick="editExpense(${e.id})">Edit</button>
                  <button class="btn btn-danger btn-sm" onclick="deleteExpenseItem(${e.id})">Del</button>
                </div>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

const EXPENSE_CATEGORIES = ['Electricity','Gas','Water','Rent','Staff Salary','Food/Ingredients','Packaging','Maintenance','Marketing','Equipment','Transport','Other'];

async function editExpense(id) {
  let exp = null;
  if (id) {
    const all = await window.api.getExpenses({});
    exp = all.find(e => e.id === id);
  }
  
  const catOptions = EXPENSE_CATEGORIES.map(c => `<option value="${c}" ${exp?.category === c ? 'selected' : ''}>${c}</option>`).join('');
  
  openModal(exp ? 'Edit Expense' : 'Add Expense', `
    <div class="form-row">
      <div class="form-group">
        <label>Category *</label>
        <select class="form-control" id="exp-cat">${catOptions}</select>
      </div>
      <div class="form-group">
        <label>Date</label>
        <input class="form-control" type="date" id="exp-date" value="${exp?.date || today()}">
      </div>
    </div>
    <div class="form-group mt-12"><label>Description</label><input class="form-control" id="exp-desc" value="${exp?.description || ''}" placeholder="What was this expense for?"></div>
    <div class="form-group mt-12"><label>Amount *</label><input class="form-control" type="number" id="exp-amount" value="${exp?.amount || ''}" min="0" step="1" placeholder="0"></div>
    <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:20px">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveExpense(${id || 'null'})">Save</button>
    </div>
  `);
}

async function saveExpense(id) {
  const data = {
    id: id || null,
    category: document.getElementById('exp-cat').value,
    description: document.getElementById('exp-desc').value.trim(),
    amount: parseFloat(document.getElementById('exp-amount').value),
    date: document.getElementById('exp-date').value,
  };
  if (!data.amount || data.amount <= 0) { toast('Enter valid amount', 'error'); return; }
  
  await window.api.saveExpense(data);
  closeModal();
  toast('Expense saved', 'success');
  filterExpenses();
}

async function deleteExpenseItem(id) {
  if (!confirm('Delete this expense?')) return;
  await window.api.deleteExpense(id);
  toast('Deleted', 'success');
  filterExpenses();
}
