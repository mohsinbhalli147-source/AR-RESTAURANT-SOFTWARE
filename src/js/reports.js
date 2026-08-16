async function loadReports() {
  const el = document.getElementById('page-reports');
  el.innerHTML = `
    <div class="page-header">
      <div><div class="page-title">Reports</div><div class="page-subtitle">Sales analytics and business insights</div></div>
    </div>
    <div class="report-tabs">
      <button class="report-tab active" onclick="showReportTab('daily', this)">📅 Daily</button>
      <button class="report-tab" onclick="showReportTab('monthly', this)">📆 Monthly</button>
    </div>
    <div id="report-controls" style="display:flex;gap:10px;margin-bottom:20px;align-items:center">
      <input class="form-control" type="date" id="report-date" value="${today()}" onchange="loadReportData()" style="width:180px">
      <button class="btn btn-primary btn-sm" onclick="loadReportData()">Generate Report</button>
    </div>
    <div id="report-content">
      <div style="text-align:center;padding:40px;color:var(--text-muted)">Select dates and generate report</div>
    </div>
  `;
  
  window._reportTab = 'daily';
  loadReportData();
}

window.showReportTab = function(tab, btn) {
  window._reportTab = tab;
  document.querySelectorAll('.report-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  
  const dateEl = document.getElementById('report-date');
  if (tab === 'monthly') {
    dateEl.type = 'month';
    dateEl.value = today().substring(0, 7);
  } else {
    dateEl.type = 'date';
    dateEl.value = today();
  }
  loadReportData();
};

async function loadReportData() {
  const tab = window._reportTab || 'daily';
  const dateVal = document.getElementById('report-date')?.value;
  if (!dateVal) return;
  
  const el = document.getElementById('report-content');
  el.innerHTML = '<div style="text-align:center;padding:20px;color:var(--text-muted)">Loading...</div>';
  
  const report = await window.api.getReport({ type: tab, startDate: dateVal });
  
  if (tab === 'daily') renderDailyReport(report, dateVal);
  else renderMonthlyReport(report, dateVal);
}

function renderDailyReport(report, date) {
  const el = document.getElementById('report-content');
  const sales = report.sales || {};
  const expenses = report.expenses || {};
  const profit = (sales.total || 0) - (expenses.total || 0);
  const byType = report.byType || [];
  const topItems = report.topItems || [];
  
  const typeMap = {};
  byType.forEach(t => { typeMap[t.order_type] = t; });
  
  el.innerHTML = `
    <div style="margin-bottom:8px;color:var(--text-secondary);font-size:13px">Report for: <b>${formatDate(date)}</b></div>
    
    <div class="stats-grid" style="margin-bottom:20px">
      <div class="stat-card accent">
        <span class="stat-icon">💰</span>
        <span class="stat-label">Total Sales</span>
        <span class="stat-value">${currency(sales.total || 0)}</span>
        <span class="stat-sub">${sales.count || 0} paid orders</span>
      </div>
      <div class="stat-card">
        <span class="stat-icon">💸</span>
        <span class="stat-label">Expenses</span>
        <span class="stat-value text-red">${currency(expenses.total || 0)}</span>
      </div>
      <div class="stat-card ${profit >= 0 ? 'green' : ''}">
        <span class="stat-icon">📈</span>
        <span class="stat-label">Net Profit</span>
        <span class="stat-value" style="color:${profit >= 0 ? 'var(--green)' : 'var(--red)'}">${currency(profit)}</span>
      </div>
    </div>
    
    <div class="grid-2" style="gap:16px">
      <div class="card">
        <div class="card-title">Sales by Order Type</div>
        ${['dine_in','takeaway','delivery'].map(t => {
          const d = typeMap[t];
          const pct = sales.total > 0 ? Math.round(((d?.total || 0) / sales.total) * 100) : 0;
          return `
          <div style="margin-bottom:14px">
            <div class="flex-between" style="margin-bottom:4px">
              <span style="font-size:13px">${orderTypeLabel(t)}</span>
              <span class="font-mono">${currency(d?.total || 0)} <span style="color:var(--text-muted);font-size:11px">(${d?.count || 0} orders)</span></span>
            </div>
            <div style="height:6px;background:var(--bg-tertiary);border-radius:3px;overflow:hidden">
              <div style="height:100%;width:${pct}%;background:var(--accent);border-radius:3px;transition:width 0.5s"></div>
            </div>
          </div>`;
        }).join('')}
      </div>
      
      <div class="card">
        <div class="card-title">Top Selling Items</div>
        ${topItems.length === 0 ? '<div style="color:var(--text-muted)">No sales data</div>' :
          topItems.slice(0,8).map((item, i) => `
          <div class="flex-between" style="padding:6px 0;border-bottom:1px solid var(--border)">
            <div style="display:flex;align-items:center;gap:8px">
              <span style="color:var(--accent);font-weight:700;font-size:12px;min-width:20px">#${i+1}</span>
              <span style="font-size:13px">${item.item_name}</span>
            </div>
            <div style="text-align:right">
              <div class="font-mono" style="font-size:13px">${currency(item.revenue)}</div>
              <div style="font-size:11px;color:var(--text-muted)">${item.qty} sold</div>
            </div>
          </div>`).join('')}
      </div>
    </div>
  `;
}

function renderMonthlyReport(report, month) {
  const el = document.getElementById('report-content');
  const sales = report.sales || {};
  const expenses = report.expenses || {};
  const daily = report.daily || [];
  const topItems = report.topItems || [];
  const profit = (sales.total || 0) - (expenses.total || 0);
  
  const maxDay = daily.length > 0 ? Math.max(...daily.map(d => d.total)) : 1;
  
  el.innerHTML = `
    <div style="margin-bottom:8px;color:var(--text-secondary);font-size:13px">Month: <b>${new Date(month + '-01').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</b></div>
    
    <div class="stats-grid" style="margin-bottom:20px">
      <div class="stat-card accent">
        <span class="stat-icon">💰</span>
        <span class="stat-label">Monthly Sales</span>
        <span class="stat-value">${currency(sales.total || 0)}</span>
        <span class="stat-sub">${sales.count || 0} orders</span>
      </div>
      <div class="stat-card">
        <span class="stat-icon">💸</span>
        <span class="stat-label">Expenses</span>
        <span class="stat-value text-red">${currency(expenses.total || 0)}</span>
      </div>
      <div class="stat-card ${profit >= 0 ? 'green' : ''}">
        <span class="stat-icon">📈</span>
        <span class="stat-label">Net Profit</span>
        <span class="stat-value" style="color:${profit >= 0 ? 'var(--green)' : 'var(--red)'}">${currency(profit)}</span>
      </div>
      <div class="stat-card blue">
        <span class="stat-icon">📅</span>
        <span class="stat-label">Avg Daily</span>
        <span class="stat-value">${daily.length > 0 ? currency((sales.total || 0) / daily.length) : currency(0)}</span>
      </div>
    </div>
    
    <div class="grid-2" style="gap:16px">
      <div class="card">
        <div class="card-title">Daily Sales Chart</div>
        <div style="display:flex;align-items:flex-end;gap:3px;height:120px;padding:8px 0">
          ${daily.map(d => {
            const h = maxDay > 0 ? Math.max(4, Math.round((d.total / maxDay) * 100)) : 4;
            const dayNum = new Date(d.date).getDate();
            return `
            <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:3px" title="${formatDate(d.date)}: ${currency(d.total)}">
              <div style="width:100%;height:${h}px;background:var(--accent);border-radius:2px 2px 0 0;opacity:0.8;min-height:4px"></div>
              <div style="font-size:9px;color:var(--text-muted)">${dayNum}</div>
            </div>`;
          }).join('')}
          ${daily.length === 0 ? '<div style="color:var(--text-muted);text-align:center;width:100%">No data</div>' : ''}
        </div>
        <div class="table-wrap" style="max-height:200px;overflow-y:auto;margin-top:8px">
          <table>
            <thead><tr><th>Date</th><th>Orders</th><th>Sales</th></tr></thead>
            <tbody>
              ${daily.map(d => `<tr><td>${formatDate(d.date)}</td><td>${d.count}</td><td class="font-mono">${currency(d.total)}</td></tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
      
      <div class="card">
        <div class="card-title">Top Items This Month</div>
        ${topItems.length === 0 ? '<div style="color:var(--text-muted)">No data</div>' :
          topItems.map((item, i) => `
          <div class="flex-between" style="padding:6px 0;border-bottom:1px solid var(--border)">
            <div style="display:flex;align-items:center;gap:8px">
              <span style="color:var(--accent);font-weight:700;min-width:20px">#${i+1}</span>
              <span style="font-size:13px">${item.item_name}</span>
            </div>
            <div style="text-align:right">
              <div class="font-mono">${currency(item.revenue)}</div>
              <div style="font-size:11px;color:var(--text-muted)">${item.qty} sold</div>
            </div>
          </div>`).join('')}
      </div>
    </div>
  `;
}
