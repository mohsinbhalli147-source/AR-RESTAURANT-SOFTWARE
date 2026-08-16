// ===== GLOBAL STATE =====
window.APP = {
  user: null,
  settings: {},
  currentPage: 'dashboard'
};

// ===== SYNC STATUS (Firebase online indicator) =====
if (window.api && window.api.onSyncStatus) {
  window.api.onSyncStatus((data) => {
    const el = document.getElementById('sync-indicator');
    if (!el) return;
    if (data.online) {
      el.classList.add('online');
      el.classList.remove('offline');
      el.title = 'Online — syncing to cloud';
      el.textContent = '●';
    } else {
      el.classList.add('offline');
      el.classList.remove('online');
      el.title = 'Offline — local only';
      el.textContent = '●';
    }
  });
}

// ===== LOGIN =====
async function doLogin() {
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;
  const errEl = document.getElementById('login-error');
  if (!username || !password) { errEl.textContent = 'Please enter username and password'; return; }
  
  try {
    const user = await window.api.login({ username, password });
    if (user) {
      APP.user = user;
      APP.settings = await window.api.getSettings();
      errEl.textContent = '';
      document.getElementById('login-screen').classList.add('hidden');
      document.getElementById('app').classList.remove('hidden');
      document.getElementById('current-user-name').textContent = `👤 ${user.name}`;
      document.getElementById('app-title').textContent = APP.settings.restaurant_name || 'MAXRO POS';
      
      // Hide users nav if not admin/manager
      if (user.role === 'cashier') {
        document.getElementById('nav-users').classList.add('hidden');
      }
      
      startClock();
      loadTheme();
      navigate('dashboard');
    } else {
      errEl.textContent = 'Invalid username or password';
    }
  } catch (e) {
    errEl.textContent = 'Login error: ' + e.message;
  }
}

document.addEventListener('keydown', (e) => {
  // Global Shortcuts
  if (e.ctrlKey) {
    switch (e.key.toLowerCase()) {
      case 'd': e.preventDefault(); navigate('dashboard'); break;
      case 'p': e.preventDefault(); navigate('pos'); break;
      case 'o': e.preventDefault(); navigate('orders'); break;
      case 'k': e.preventDefault(); navigate('kds'); break;
      case 'i': e.preventDefault(); navigate('inventory'); break;
      case 's': e.preventDefault(); navigate('settings'); break;
      case 'l': e.preventDefault(); toggleTheme(); break;
    }
  }
  
  // POS Specific Shortcuts
  if (APP.currentPage === 'pos') {
    if (e.key === 'F12') { e.preventDefault(); openPaymentModal(); }
    if (e.key === 'F5') { e.preventDefault(); loadPOS(); }
    if (e.ctrlKey && e.key === 'Enter') { e.preventDefault(); openPaymentModal(); }
  }
  
  if (e.key === 'Enter' && document.getElementById('login-password') === document.activeElement) {
    doLogin();
  }
});

// ===== LOGOUT =====
function doLogout() {
  APP.user = null;
  document.getElementById('app').classList.add('hidden');
  document.getElementById('login-screen').classList.remove('hidden');
  document.getElementById('login-username').value = '';
  document.getElementById('login-password').value = '';
  document.getElementById('login-error').textContent = '';
}

// ===== NAVIGATION =====
function navigate(page) {
  // Hide all pages
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  
  // Show target
  const pageEl = document.getElementById(`page-${page}`);
  if (pageEl) pageEl.classList.add('active');
  
  // Active nav
  const navEl = document.querySelector(`[data-page="${page}"]`);
  if (navEl) navEl.classList.add('active');
  
  APP.currentPage = page;
  
  // Load page content
  const loaders = {
    dashboard: loadDashboard,
    pos: loadPOS,
    orders: loadOrders,
    delivery: loadDelivery,
    mdelivery: loadDeliveries,
    kds: loadKDS,
    inventory: loadInventory,
    customers: loadCustomers,
    expenses: loadExpenses,
    reports: loadReports,
    counter: loadCounter,
    users: loadUsers,
    settings: loadSettings,
  };
  if (loaders[page]) loaders[page]();
}

// ===== CLOCK =====
function startClock() {
  const el = document.getElementById('current-time');
  const tick = () => {
    const now = new Date();
    el.textContent = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) +
      '  ' + now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };
  tick();
  setInterval(tick, 1000);
}

// ===== THEME TOGGLE =====
function toggleTheme() {
  document.body.classList.toggle('light-theme');
  const isLight = document.body.classList.contains('light-theme');
  const btn = document.getElementById('theme-toggle');
  btn.textContent = isLight ? '☀️' : '🌙';
  
  // Save theme preference
  const theme = isLight ? 'light' : 'dark';
  APP.settings.theme = theme;
  window.api.saveSettings({ theme });
}

// Load saved theme
function loadTheme() {
  const theme = APP.settings.theme || 'dark';
  if (theme === 'light') {
    document.body.classList.add('light-theme');
    document.getElementById('theme-toggle').textContent = '☀️';
  }
}

// ===== MODAL =====
function openModal(title, bodyHTML, size = '') {
  const overlay = document.getElementById('modal-overlay');
  const box = document.getElementById('modal-box');
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = bodyHTML;
  box.className = `modal-box ${size}`;
  overlay.classList.remove('hidden');
}

function closeModal(e) {
  if (e && e.target !== document.getElementById('modal-overlay')) return;
  document.getElementById('modal-overlay').classList.add('hidden');
  document.getElementById('modal-body').innerHTML = '';
}

// ===== TOAST =====
function toast(msg, type = 'info', duration = 3000) {
  const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${icons[type] || ''}</span><span>${msg}</span>`;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), duration);
}

// ===== CURRENCY =====
function currency(amount) {
  const sym = APP.settings.currency || 'Rs.';
  return `${sym} ${parseFloat(amount || 0).toLocaleString('en-PK', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

// ===== DATE HELPERS =====
function today() { return new Date().toISOString().split('T')[0]; }
function formatDate(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
function formatTime(d) {
  if (!d) return '';
  return new Date(d).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}
function formatDateTime(d) { return `${formatDate(d)} ${formatTime(d)}`; }

// ===== CONFIRM =====
function confirmAction(msg, cb) {
  openModal('Confirm Action', `
    <p style="color:var(--text-secondary);margin-bottom:20px">${msg}</p>
    <div style="display:flex;gap:10px;justify-content:flex-end">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-danger" onclick="(${cb.toString()})();closeModal()">Confirm</button>
    </div>
  `);
}

// ===== ORDER TYPE LABELS =====
function orderTypeLabel(t) {
  const map = { dine_in: '🪑 Dine In', takeaway: '🥡 Takeaway', delivery: '🛵 Delivery' };
  return map[t] || t;
}
function orderStatusBadge(s) {
  const map = {
    open: 'badge-orange', closed: 'badge-green', cancelled: 'badge-red'
  };
  return `<span class="badge ${map[s] || 'badge-gray'}">${s}</span>`;
}
function paymentStatusBadge(s) {
  return s === 'paid' ? '<span class="badge badge-green">Paid</span>' : '<span class="badge badge-yellow">Unpaid</span>';
}

// ===== PRINT HELPERS =====
function buildKitchenSlip(order, items, settings) {
  const lines = items.map(i => `
    <tr>
      <td style="font-size:18px;padding:4px 8px;font-weight:700">${i.quantity}x</td>
      <td style="font-size:16px;padding:4px 8px">${i.item_name}${i.size_name ? ` (${i.size_name})` : ''}${i.extras ? ` +${i.extras}` : ''}</td>
    </tr>`).join('');
  
  return `
  <html><head><style>
    body{font-family:monospace;margin:0;padding:10px;background:white;color:black}
    h2{text-align:center;font-size:22px;margin:0 0 4px}
    .order-num{text-align:center;font-size:28px;font-weight:bold;border:2px solid black;padding:6px;margin:8px 0}
    .type{text-align:center;font-size:14px;margin-bottom:10px}
    table{width:100%;border-collapse:collapse}
    hr{border:1px dashed black;margin:8px 0}
  </style></head><body>
    <h2>🍳 KITCHEN ORDER</h2>
    <hr>
    <div class="order-num">#${order.order_number}</div>
    <div class="type">${orderTypeLabel(order.order_type)}${order.table_id ? ` | Table ${order.table_name || order.table_id}` : ''}</div>
    <hr>
    <table>${lines}</table>
    <hr>
    <p style="text-align:center;font-size:11px">${new Date().toLocaleString()}</p>
  </body></html>`;
}

function buildKitchenSlipPro(order) {
  const settings = APP.settings || {};
  return `
    <div style="width: 80mm; font-family: 'Courier New', monospace; padding: 10px; color: black; background: white;">
      <div style="text-align: center; border-bottom: 2px solid black; padding-bottom: 5px; margin-bottom: 10px;">
        <h2 style="margin: 0; font-size: 24px;">KITCHEN ORDER</h2>
        <div style="font-size: 18px; font-weight: bold;">#${order.order_number}</div>
        <div style="font-size: 14px;">${orderTypeLabel(order.order_type)}</div>
      </div>
      
      <div style="margin-bottom: 10px; font-size: 14px;">
        <div>Date: ${new Date(order.created_at).toLocaleString()}</div>
        ${order.table_id ? `<div>Table: ${order.table_name || 'N/A'}</div>` : ''}
      </div>

      <table style="width: 100%; border-collapse: collapse; font-size: 16px;">
        <thead style="border-bottom: 1px dashed black;">
          <tr>
            <th style="text-align: left; padding: 5px 0;">Item</th>
            <th style="text-align: right; padding: 5px 0;">Qty</th>
          </tr>
        </thead>
        <tbody>
          ${order.items.map(item => `
            <tr style="border-bottom: 1px solid #eee;">
              <td style="padding: 8px 0;">
                <div style="font-weight: bold;">${item.item_name}</div>
                ${item.size_name ? `<div style="font-size: 13px;">Size: ${item.size_name}</div>` : ''}
                ${item.notes ? `<div style="font-size: 13px; color: #333;">* ${item.notes}</div>` : ''}
              </td>
              <td style="text-align: right; font-weight: bold; font-size: 20px;">${item.quantity}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      
      <div style="text-align: center; margin-top: 20px; border-top: 2px solid black; padding-top: 10px; font-size: 12px;">
        END OF ORDER
      </div>
    </div>
  `;
}

function buildReceipt(order, settings) {
  const items = order.items || [];
  const lines = items.map(i => `
    <tr>
      <td style="padding:3px 4px">${i.item_name}${i.size_name ? `<br><small>(${i.size_name})</small>` : ''}</td>
      <td style="text-align:center;padding:3px 4px">${i.quantity}</td>
      <td style="text-align:right;padding:3px 4px">${currency(i.total_price)}</td>
    </tr>`).join('');
  
  const pmMap = { cash: '💵 Cash', online: '📱 Online', bank: '🏦 Bank', wallet: '💳 Wallet' };
  
  return `
  <html><head><style>
    body{font-family:monospace;margin:0;padding:10px;background:white;color:black;width:300px}
    h1{text-align:center;font-size:20px;margin:0 0 4px;font-weight:bold}
    .sub{text-align:center;font-size:11px;margin-bottom:2px}
    hr{border:1px dashed black;margin:6px 0}
    table{width:100%;border-collapse:collapse;font-size:13px}
    .total-row td{font-weight:bold;font-size:15px;padding:4px}
    .paid-stamp{text-align:center;border:3px solid green;color:green;font-size:28px;font-weight:bold;padding:6px;margin:10px 0;letter-spacing:4px}
    .footer{text-align:center;font-size:10px;margin-top:6px}
    th{text-align:left;font-size:11px;color:#666;padding:3px 4px}
  </style></head><body>
    <h1>${settings.restaurant_name || 'MAXRO PIZZA'}</h1>
    <div class="sub">${settings.restaurant_address || ''}</div>
    <div class="sub">${settings.restaurant_phone || ''}</div>
    <hr>
    <div style="font-size:12px">Order: <b>#${order.order_number}</b></div>
    <div style="font-size:12px">Type: ${orderTypeLabel(order.order_type)}</div>
    ${order.customer_name ? `<div style="font-size:12px">Customer: ${order.customer_name}</div>` : ''}
    <div style="font-size:11px;color:#666">${new Date(order.paid_at || Date.now()).toLocaleString()}</div>
    <hr>
    <table>
      <thead><tr><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Price</th></tr></thead>
      <tbody>${lines}</tbody>
    </table>
    <hr>
    <table>
      <tr><td>Subtotal</td><td style="text-align:right">${currency(order.subtotal)}</td></tr>
      ${order.tax > 0 ? `<tr><td>Tax</td><td style="text-align:right">${currency(order.tax)}</td></tr>` : ''}
      ${order.discount > 0 ? `<tr><td>Discount</td><td style="text-align:right">-${currency(order.discount)}</td></tr>` : ''}
      <tr class="total-row"><td>TOTAL</td><td style="text-align:right">${currency(order.total)}</td></tr>
      <tr><td>Paid (${pmMap[order.payment_method] || order.payment_method})</td><td style="text-align:right">${currency(order.amount_paid)}</td></tr>
      ${order.change_amount > 0 ? `<tr><td>Change</td><td style="text-align:right">${currency(order.change_amount)}</td></tr>` : ''}
    </table>
    <div class="paid-stamp">✓ PAID</div>
    <div class="footer">${settings.receipt_footer || 'Thank you!'}</div>
  </body></html>`;
}

function buildWhatsAppMessage(order, settings) {
  const items = (order.items || []).map(i => `• ${i.quantity}x ${i.item_name}${i.size_name ? ` (${i.size_name})` : ''} - ${currency(i.total_price)}`).join('\n');
  return `🍕 *${settings.restaurant_name || 'MAXRO PIZZA'}*

Order #${order.order_number}
${orderTypeLabel(order.order_type)}

*Items:*
${items}

*Subtotal:* ${currency(order.subtotal)}
${order.tax > 0 ? `*Tax:* ${currency(order.tax)}\n` : ''}*TOTAL: ${currency(order.total)}*

Payment: ${order.payment_method || 'Pending'}
Status: ✅ PAID

${settings.receipt_footer || 'Thank you for your order!'}`;
}
