// ===== DAILY COUNTER =====
// Roz 1 se start: open today's counter, close at end of day with counted cash.

async function loadCounter() {
  const el = document.getElementById('page-counter');
  el.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px">
      <h2 style="font-size:22px;font-weight:800">🧮 Daily Counter</h2>
      <button class="btn btn-secondary btn-sm" onclick="loadCounter()">↻ Refresh</button>
    </div>
    <div id="counter-content">Loading...</div>
    <h3 style="font-size:16px;font-weight:700;margin:24px 0 12px">History</h3>
    <div id="counter-history"></div>
  `;
  await refreshCounter();
  await loadCounterHistory();
}

async function refreshCounter() {
  const el = document.getElementById('counter-content');
  try {
    const status = await window.api.getCounterStatus();
    renderCounterStatus(status);
  } catch (e) {
    el.innerHTML = `<div class="text-red">Failed to load counter: ${e.message}</div>`;
  }
}

function renderCounterStatus(status) {
  const el = document.getElementById('counter-content');
  const d = status.data || status;
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  let heroClass = 'not-opened';
  let heroStatus = 'Not Opened';
  let heroAmount = '—';
  if (d.status === 'open') { heroClass = ''; heroStatus = 'OPEN'; heroAmount = currency(d.total_sales || 0); }
  if (d.status === 'closed') { heroClass = 'closed'; heroStatus = 'CLOSED'; heroAmount = currency(d.total_sales || 0); }

  const expected = d.expected_cash !== undefined ? d.expected_cash : (d.opening_cash || 0);

  el.innerHTML = `
    <div class="counter-hero ${heroClass}">
      <div>
        <div class="ch-status">${heroStatus} · ${today}</div>
        <div class="ch-title">Today's Sales</div>
      </div>
      <div class="ch-amount">${heroAmount}</div>
    </div>

    <div class="counter-stats">
      <div class="counter-stat-card">
        <div class="csc-label">Opening Cash</div>
        <div class="csc-value">${currency(d.opening_cash || 0)}</div>
      </div>
      <div class="counter-stat-card">
        <div class="csc-label">Orders (Paid)</div>
        <div class="csc-value">${d.order_count || 0}</div>
      </div>
      <div class="counter-stat-card">
        <div class="csc-label">Total Sales</div>
        <div class="csc-value green">${currency(d.total_sales || 0)}</div>
      </div>
      <div class="counter-stat-card">
        <div class="csc-label">Open Orders</div>
        <div class="csc-value">${d.open_orders || 0}</div>
      </div>
    </div>

    <div id="counter-actions"></div>
  `;

  const actionsEl = document.getElementById('counter-actions');
  if (d.status === 'not_opened') {
    actionsEl.innerHTML = `
      <div class="form-group" style="max-width:400px">
        <label>Opening Cash (Rs.)</label>
        <div style="display:flex;gap:8px">
          <input class="form-control" type="number" id="opening-cash" value="0" min="0">
          <button class="btn btn-success" onclick="openCounter()">🔓 Open Counter</button>
        </div>
      </div>
    `;
  } else if (d.status === 'open') {
    const diff = (d.difference !== null && d.difference !== undefined) ? d.difference : 0;
    actionsEl.innerHTML = `
      <div class="counter-stat-card" style="margin-bottom:14px">
        <div class="csc-label">Expected Cash (opening + cash sales)</div>
        <div class="csc-value">${currency(expected)}</div>
      </div>
      <div class="form-group" style="max-width:400px">
        <label>Counted Cash (Rs.)</label>
        <input class="form-control" type="number" id="counted-cash" value="${expected}" min="0" oninput="updateCloseDiff(${expected})">
      </div>
      <div id="close-diff" class="text-sm" style="margin:6px 0 12px">Difference: <b>Rs. 0</b></div>
      <div class="form-group" style="max-width:400px">
        <label>Notes (optional)</label>
        <textarea class="form-control" id="counter-notes" rows="2" placeholder="Any notes..."></textarea>
      </div>
      <button class="btn btn-danger" onclick="closeCounter()">🔒 Close Counter & Settle</button>
    `;
    updateCloseDiff(expected);
  } else {
    // closed
    const diff = d.difference || 0;
    actionsEl.innerHTML = `
      <div class="counter-stats" style="grid-template-columns:1fr 1fr 1fr">
        <div class="counter-stat-card">
          <div class="csc-label">Expected Cash</div>
          <div class="csc-value">${currency(d.expected_cash || 0)}</div>
        </div>
        <div class="counter-stat-card">
          <div class="csc-label">Counted Cash</div>
          <div class="csc-value">${currency(d.counted_cash || 0)}</div>
        </div>
        <div class="counter-stat-card">
          <div class="csc-label">Difference</div>
          <div class="csc-value ${diff >= 0 ? 'green' : 'red'}">${diff >= 0 ? '+' : ''}${currency(diff)}</div>
        </div>
      </div>
      ${d.notes ? `<div class="text-sm text-muted" style="margin-top:10px">📝 ${d.notes}</div>` : ''}
      <div class="text-sm text-muted" style="margin-top:10px">Opened by ${d.opened_by || '—'} at ${fmt(d.opened_at)} · Closed by ${d.closed_by || '—'} at ${fmt(d.closed_at)}</div>
    `;
  }
}

window.updateCloseDiff = function(expected) {
  const counted = parseFloat(document.getElementById('counted-cash')?.value || 0);
  const diff = counted - expected;
  const el = document.getElementById('close-diff');
  if (el) {
    el.innerHTML = `Difference: <b class="${diff >= 0 ? 'text-green' : 'text-red'}">${diff >= 0 ? '+' : ''}${currency(diff)}</b>`;
  }
};

async function openCounter() {
  const openingCash = parseFloat(document.getElementById('opening-cash').value || 0);
  const result = await window.api.openCounter({ opening_cash: openingCash, opened_by: APP.user ? APP.user.name : 'Unknown' });
  if (result.success) {
    toast('Counter opened for today', 'success');
    await refreshCounter();
  } else {
    toast(result.error || 'Failed to open counter', 'error');
  }
}

async function closeCounter() {
  const countedCash = parseFloat(document.getElementById('counted-cash').value || 0);
  const notes = document.getElementById('counter-notes').value;
  if (!confirm('Close counter for today? This cannot be undone.')) return;
  const result = await window.api.closeCounter({ counted_cash: countedCash, notes, closed_by: APP.user ? APP.user.name : 'Unknown' });
  if (result.success) {
    const d = result.data;
    toast(`Counter closed. Difference: ${currency(d.difference)}`, d.difference === 0 ? 'success' : 'info');
    await refreshCounter();
    await loadCounterHistory();
  } else {
    toast(result.error || 'Failed to close counter', 'error');
  }
}

async function loadCounterHistory() {
  const el = document.getElementById('counter-history');
  try {
    const result = await window.api.getCounterHistory();
    const data = result.data || result;
    if (!data || data.length === 0) {
      el.innerHTML = '<div class="text-muted text-sm">No counter history yet</div>';
      return;
    }
    el.innerHTML = `
      <table class="counter-history-table">
        <thead>
          <tr><th>Date</th><th>Status</th><th>Opening</th><th>Sales</th><th>Orders</th><th>Expected</th><th>Counted</th><th>Diff</th></tr>
        </thead>
        <tbody>
          ${data.map(c => {
            const diff = c.difference;
            const diffClass = diff === null ? '' : (diff >= 0 ? 'diff-positive' : 'diff-negative');
            const diffTxt = diff === null ? '—' : `${diff >= 0 ? '+' : ''}${currency(diff)}`;
            return `<tr>
              <td>${c.counter_date}</td>
              <td>${c.status === 'open' ? '🟢 Open' : '🔒 Closed'}</td>
              <td>${currency(c.opening_cash || 0)}</td>
              <td>${currency(c.total_sales || 0)}</td>
              <td>${c.order_count || 0}</td>
              <td>${currency(c.expected_cash || 0)}</td>
              <td>${c.counted_cash !== null ? currency(c.counted_cash) : '—'}</td>
              <td class="${diffClass}">${diffTxt}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    `;
  } catch (e) {
    el.innerHTML = `<div class="text-red text-sm">Failed to load history: ${e.message}</div>`;
  }
}

function fmt(dt) {
  if (!dt) return '—';
  try { return new Date(dt).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); }
  catch { return dt; }
}
