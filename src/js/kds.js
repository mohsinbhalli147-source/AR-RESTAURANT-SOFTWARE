async function loadKDS() {
  const el = document.getElementById('page-kds');
  el.innerHTML = `<div class="page-header">
    <div>
      <div class="page-title">Kitchen Display</div>
      <div class="page-subtitle">Real-time orders for preparation</div>
    </div>
    <button class="btn btn-secondary btn-sm" onclick="loadKDS()">🔄 Refresh</button>
  </div>
  <div class="kds-grid" id="kds-items">
    <div style="text-align:center;padding:40px;color:var(--text-muted);grid-column:1/-1">Loading kitchen orders...</div>
  </div>`;

  try {
    const orders = await window.api.getOrders({ status: 'open' });
    const kdsItems = document.getElementById('kds-items');
    
    // Filter orders that need preparation (dine-in, takeaway, delivery)
    const activeOrders = orders.filter(o => o.status === 'open' || o.status === 'preparing');
    
    if (activeOrders.length === 0) {
      kdsItems.innerHTML = `<div style="text-align:center;padding:40px;color:var(--text-muted);grid-column:1/-1">No active kitchen orders</div>`;
      return;
    }

    kdsItems.innerHTML = activeOrders.map(o => {
      const timeDiff = Math.floor((new Date() - new Date(o.created_at)) / 60000);
      const isUrgent = timeDiff > 15;
      
      return `
        <div class="kds-card ${isUrgent ? 'urgent' : ''}">
          <div class="kds-card-header">
            <div>
              <div style="font-weight:700">#${o.order_number}</div>
              <div style="font-size:11px;color:var(--text-secondary)">${orderTypeLabel(o.order_type)}</div>
            </div>
            <div class="kds-time">${timeDiff}m</div>
          </div>
          <div class="kds-items">
            ${o.items.map(item => `
              <div class="kds-item">
                <span>${item.item_name} ${item.size_name ? `(${item.size_name})` : ''}</span>
                <span class="kds-item-qty">x${item.quantity}</span>
              </div>
              ${item.notes ? `<div style="font-size:11px;color:var(--accent);margin-top:-4px">Note: ${item.notes}</div>` : ''}
            `).join('')}
          </div>
          <div class="kds-actions">
            <button class="btn btn-sm btn-secondary" onclick="printKOT(${o.id})">🖨️ KOT</button>
            <button class="btn btn-sm btn-success" onclick="completeKDSOrder(${o.id})">✅ Done</button>
          </div>
        </div>
      `;
    }).join('');
    
  } catch (e) {
    console.error('KDS load error:', e);
  }
}

async function completeKDSOrder(orderId) {
  try {
    // In a real system, we'd update status to 'ready' or 'completed'
    // For now, let's mark it as printed if not already
    await window.api.markItemsPrinted(orderId);
    toast('Order marked as ready!', 'success');
    loadKDS();
  } catch (e) {
    toast('Error: ' + e.message, 'error');
  }
}

async function printKOT(orderId) {
  try {
    const order = await window.api.getOrder(orderId);
    const html = buildKitchenSlip(order);
    await window.api.print(html);
    toast('KOT Printed!', 'success');
  } catch (e) {
    toast('Print Error: ' + e.message, 'error');
  }
}
