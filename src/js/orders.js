async function loadOrders() {
  const el = document.getElementById('page-orders');
  el.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-title">Orders</div>
        <div class="page-subtitle">Manage all restaurant orders</div>
      </div>
      <div style="display:flex;gap:10px;align-items:center">
        <select class="form-control" id="order-filter-type" onchange="filterOrders()" style="width:140px">
          <option value="">All Types</option>
          <option value="dine_in">Dine In</option>
          <option value="takeaway">Takeaway</option>
          <option value="delivery">Delivery</option>
        </select>
        <select class="form-control" id="order-filter-status" onchange="filterOrders()" style="width:130px">
          <option value="">All Status</option>
          <option value="open">Open</option>
          <option value="closed">Closed</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <input class="form-control" type="date" id="order-filter-date" value="${today()}" onchange="filterOrders()" style="width:150px">
        <button class="btn btn-secondary btn-sm" onclick="document.getElementById('order-filter-date').value='';filterOrders()">Clear Date</button>
      </div>
    </div>
    
    <div class="card">
      <div id="orders-table">Loading...</div>
    </div>
  `;
  
  filterOrders();
}

async function filterOrders() {
  const type = document.getElementById('order-filter-type')?.value;
  const status = document.getElementById('order-filter-status')?.value;
  const date = document.getElementById('order-filter-date')?.value;
  
  const filters = {};
  if (type) filters.type = type;
  if (status) filters.status = status;
  if (date) filters.date = date;
  
  const orders = await window.api.getOrders(filters);
  renderOrdersTable(orders);
}

function renderOrdersTable(orders) {
  const el = document.getElementById('orders-table');
  if (!el) return;
  
  if (orders.length === 0) {
    el.innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-muted)">No orders found</div>';
    return;
  }
  
  el.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Order #</th>
            <th>Type</th>
            <th>Customer</th>
            <th>Items</th>
            <th>Total</th>
            <th>Payment</th>
            <th>Status</th>
            <th>Time</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${orders.map(o => `
            <tr>
              <td class="font-mono fw-700">#${o.order_number}</td>
              <td>${orderTypeLabel(o.order_type)}</td>
              <td>${o.customer_name || '<span style="color:var(--text-muted)">—</span>'}</td>
              <td><span class="badge badge-gray">${o.items?.length || 0} items</span></td>
              <td class="font-mono text-accent fw-700">${currency(o.total)}</td>
              <td>${paymentStatusBadge(o.payment_status)}</td>
              <td>${orderStatusBadge(o.status)}</td>
              <td style="color:var(--text-muted);font-size:12px">${formatDateTime(o.created_at)}</td>
              <td>
                <div style="display:flex;gap:4px">
                  <button class="btn btn-secondary btn-sm" onclick="viewOrderDetails(${o.id})">View</button>
                  ${o.status === 'open' ? `<button class="btn btn-primary btn-sm" onclick="openOrderInPOS(${o.id})">Edit</button>` : ''}
                  ${o.payment_status === 'paid' ? `<button class="btn btn-secondary btn-sm" onclick="reprintReceipt(${o.id})">🖨️</button>` : ''}
                </div>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function viewOrderDetails(orderId) {
  const order = await window.api.getOrder(orderId);
  if (!order) return;
  
  const itemRows = (order.items || []).map(i => {
    let extras = '';
    try { extras = JSON.parse(i.extras || '[]').map(e => e.name).join(', '); } catch {}
    return `<tr>
      <td>${i.item_name}${i.size_name ? ` <span style="color:var(--text-muted)">(${i.size_name})</span>` : ''}</td>
      <td>${extras || '—'}</td>
      <td style="text-align:center">${i.quantity}</td>
      <td class="font-mono" style="text-align:right">${currency(i.unit_price)}</td>
      <td class="font-mono" style="text-align:right">${currency(i.total_price)}</td>
    </tr>`;
  }).join('');
  
  openModal(`Order Details — #${order.order_number}`, `
    <div class="grid-2" style="margin-bottom:16px;gap:12px">
      <div><span class="text-muted text-sm">Type</span><br><b>${orderTypeLabel(order.order_type)}</b></div>
      <div><span class="text-muted text-sm">Status</span><br>${orderStatusBadge(order.status)}</div>
      <div><span class="text-muted text-sm">Customer</span><br><b>${order.customer_name || '—'}</b></div>
      <div><span class="text-muted text-sm">Phone</span><br><b>${order.customer_phone || '—'}</b></div>
      ${order.customer_address ? `<div style="grid-column:1/-1"><span class="text-muted text-sm">Address</span><br><b>${order.customer_address}</b></div>` : ''}
      <div><span class="text-muted text-sm">Created</span><br>${formatDateTime(order.created_at)}</div>
      <div><span class="text-muted text-sm">Payment</span><br>${paymentStatusBadge(order.payment_status)}</div>
    </div>
    
    <div class="table-wrap" style="margin-bottom:16px">
      <table>
        <thead><tr><th>Item</th><th>Extras</th><th style="text-align:center">Qty</th><th style="text-align:right">Price</th><th style="text-align:right">Total</th></tr></thead>
        <tbody>${itemRows}</tbody>
      </table>
    </div>
    
    <div style="background:var(--bg-tertiary);border-radius:8px;padding:14px">
      <div class="summary-row"><span>Subtotal</span><span class="font-mono">${currency(order.subtotal)}</span></div>
      ${order.tax > 0 ? `<div class="summary-row"><span>Tax</span><span class="font-mono">${currency(order.tax)}</span></div>` : ''}
      ${order.discount > 0 ? `<div class="summary-row"><span>Discount</span><span class="font-mono">-${currency(order.discount)}</span></div>` : ''}
      <div class="summary-row" style="font-size:18px;font-weight:800;margin-top:8px;padding-top:8px;border-top:1px solid var(--border)">
        <span>TOTAL</span><span class="text-accent font-mono">${currency(order.total)}</span>
      </div>
      ${order.payment_status === 'paid' ? `
        <div class="summary-row text-muted text-sm"><span>Paid (${order.payment_method})</span><span>${currency(order.amount_paid)}</span></div>
        ${order.change_amount > 0 ? `<div class="summary-row text-muted text-sm"><span>Change</span><span>${currency(order.change_amount)}</span></div>` : ''}
      ` : ''}
    </div>
    
    <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap">
      ${order.payment_status === 'paid' ? `<button class="btn btn-secondary" onclick="reprintReceipt(${order.id})">🖨️ Print Receipt</button>` : ''}
      ${order.customer_phone && order.payment_status === 'paid' ? `<button class="btn btn-success" onclick="sendWhatsApp(${order.id})">📱 WhatsApp Bill</button>` : ''}
      <button class="btn btn-secondary" onclick="closeModal()">Close</button>
    </div>
  `, 'modal-lg');
}

async function reprintReceipt(orderId) {
  const order = await window.api.getOrder(orderId);
  const html = buildReceipt(order, APP.settings);
  await window.api.print(html);
  toast('Receipt sent to printer', 'success');
}

async function sendWhatsApp(orderId) {
  const order = await window.api.getOrder(orderId);
  const msg = buildWhatsAppMessage(order, APP.settings);
  await window.api.openWhatsapp({ phone: order.customer_phone, message: msg });
}

async function openOrderInPOS(orderId) {
  const order = await window.api.getOrder(orderId);
  if (!order) return;
  
  navigate('pos');
  setTimeout(async () => {
    POS.currentOrder = order;
    POS.cart = order.items || [];
    renderCart();
  }, 100);
}
