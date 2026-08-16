async function loadDashboard() {
  const el = document.getElementById('page-dashboard');
  el.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:200px"><div style="color:var(--text-muted)">Loading...</div></div>`;
  
  try {
    const [report, openOrders, lowStock] = await Promise.all([
      window.api.getReport({ type: 'daily', startDate: today() }),
      window.api.getOrders({ status: 'open' }),
      window.api.getInventory(),
    ]);
    
    const low = lowStock.filter(i => i.quantity <= i.min_quantity);
    const totalSales = report.sales?.total || 0;
    const totalOrders = report.sales?.count || 0;
    const expenses = report.expenses?.total || 0;
    const profit = totalSales - expenses;
    
    const typeMap = {};
    (report.byType || []).forEach(t => { typeMap[t.order_type] = t; });
    
    el.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-title">Dashboard</div>
          <div class="page-subtitle">Today — ${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
        </div>
        <button class="btn btn-secondary btn-sm" onclick="loadDashboard()">🔄 Refresh</button>
      </div>

      <div class="stats-grid">
        <div class="stat-card accent">
          <span class="stat-icon">💰</span>
          <span class="stat-label">Today's Sales</span>
          <span class="stat-value">${currency(totalSales)}</span>
          <span class="stat-sub">${totalOrders} orders</span>
        </div>
        <div class="stat-card green">
          <span class="stat-icon">📋</span>
          <span class="stat-label">Open Orders</span>
          <span class="stat-value">${openOrders.length}</span>
          <span class="stat-sub">Active now</span>
        </div>
        <div class="stat-card blue">
          <span class="stat-icon">💸</span>
          <span class="stat-label">Expenses</span>
          <span class="stat-value">${currency(expenses)}</span>
          <span class="stat-sub">Today</span>
        </div>
        <div class="stat-card purple">
          <span class="stat-icon">📈</span>
          <span class="stat-label">Net Profit</span>
          <span class="stat-value" style="color:${profit >= 0 ? 'var(--green)' : 'var(--red)'}">${currency(profit)}</span>
          <span class="stat-sub">Sales - Expenses</span>
        </div>
      </div>

      <div class="grid-3" style="gap:16px;margin-bottom:20px">
        <div class="card">
          <div class="card-title">By Order Type</div>
          <div style="display:flex;flex-direction:column;gap:10px">
            ${['dine_in','takeaway','delivery'].map(t => `
              <div style="display:flex;justify-content:space-between;align-items:center">
                <span style="font-size:13px">${orderTypeLabel(t)}</span>
                <div style="text-align:right">
                  <div style="font-weight:700;font-family:var(--font-mono)">${currency(typeMap[t]?.total || 0)}</div>
                  <div style="font-size:11px;color:var(--text-muted)">${typeMap[t]?.count || 0} orders</div>
                </div>
              </div>`).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-title">Top Items Today</div>
          <div style="display:flex;flex-direction:column;gap:6px">
            ${(report.topItems || []).slice(0,6).map((item, i) => `
              <div style="display:flex;justify-content:space-between;align-items:center">
                <div style="display:flex;align-items:center;gap:6px">
                  <span style="color:var(--accent);font-weight:700;font-size:12px">#${i+1}</span>
                  <span style="font-size:13px">${item.item_name}</span>
                </div>
                <span style="font-size:12px;color:var(--text-secondary)">${item.qty} sold</span>
              </div>`).join('') || '<div style="color:var(--text-muted);font-size:13px">No sales yet today</div>'}
          </div>
        </div>

        <div class="card">
          <div class="card-title" style="color:${low.length > 0 ? 'var(--red)' : 'var(--text-secondary)'}">
            ${low.length > 0 ? '⚠️' : '✅'} Stock Alerts (${low.length})
          </div>
          <div style="display:flex;flex-direction:column;gap:6px">
            ${low.length === 0 ? '<div style="color:var(--text-muted);font-size:13px">All stock levels OK</div>' :
              low.map(i => `
                <div style="display:flex;justify-content:space-between;align-items:center">
                  <span style="font-size:13px">${i.name}</span>
                  <span class="badge badge-red">${i.quantity} ${i.unit} left</span>
                </div>`).join('')}
          </div>
        </div>
      </div>

      <div class="grid-2" style="gap:16px">
        <div class="card">
          <div class="flex-between mb-12">
            <div class="card-title" style="margin:0">Recent Orders</div>
            <button class="btn btn-secondary btn-sm" onclick="navigate('orders')">View All</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Order</th><th>Type</th><th>Total</th><th>Status</th></tr></thead>
              <tbody>
                ${openOrders.slice(0,8).map(o => `
                  <tr>
                    <td class="font-mono">#${o.order_number}</td>
                    <td>${orderTypeLabel(o.order_type)}</td>
                    <td class="font-mono text-accent">${currency(o.total)}</td>
                    <td>${orderStatusBadge(o.status)}</td>
                  </tr>`).join('') || '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:20px">No open orders</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="flex-between mb-12">
            <div class="card-title" style="margin:0">Quick Actions</div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
            <button class="btn btn-primary" onclick="navigate('pos')">🛒 New Order</button>
            <button class="btn btn-secondary" onclick="navigate('orders')">📋 View Orders</button>
            <button class="btn btn-secondary" onclick="navigate('delivery')">🛵 Delivery</button>
            <button class="btn btn-secondary" onclick="navigate('expenses')">💸 Add Expense</button>
            <button class="btn btn-secondary" onclick="navigate('inventory')">📦 Inventory</button>
            <button class="btn btn-secondary" onclick="navigate('reports')">📈 Reports</button>
          </div>
        </div>
      </div>
    `;
  } catch (e) {
    el.innerHTML = `<div style="color:var(--red);padding:20px">Error loading dashboard: ${e.message}</div>`;
  }
}
