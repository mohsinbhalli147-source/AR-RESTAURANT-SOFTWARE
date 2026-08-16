async function loadDelivery() {
  const el = document.getElementById('page-delivery');
  el.innerHTML = `
    <div class="page-header">
      <div><div class="page-title">Delivery Management</div><div class="page-subtitle">Track active delivery orders</div></div>
      <button class="btn btn-secondary" onclick="loadDelivery()">🔄 Refresh</button>
    </div>
    <div id="delivery-list">Loading...</div>
  `;
  
  await refreshDeliveries();
}

async function refreshDeliveries() {
  const deliveries = await window.api.getDeliveries();
  const el = document.getElementById('delivery-list');
  if (!el) return;
  
  // Also get open delivery orders that might not have a delivery record
  const allOrders = await window.api.getOrders({ status: 'open', type: 'delivery' });
  
  // Create a map of delivery records
  const deliveryMap = {};
  deliveries.forEach(d => { deliveryMap[d.order_id] = d; });
  
  if (allOrders.length === 0) {
    el.innerHTML = '<div style="text-align:center;padding:60px;color:var(--text-muted)"><span style="font-size:48px">🛵</span><br><br>No active delivery orders</div>';
    return;
  }
  
  el.innerHTML = allOrders.map(order => {
    const del = deliveryMap[order.id] || {};
    const status = del.status || 'preparing';
    const steps = ['preparing', 'out_for_delivery', 'delivered'];
    const currentStep = steps.indexOf(status);
    
    const statusLabels = { preparing: 'Preparing', out_for_delivery: 'Out for Delivery', delivered: 'Delivered' };
    const statusColors = { preparing: 'var(--yellow)', out_for_delivery: 'var(--accent)', delivered: 'var(--green)' };
    
    return `
    <div class="delivery-card">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px">
        <div>
          <div style="font-weight:700;font-size:15px">#${order.order_number}</div>
          <div style="font-size:13px;color:var(--text-muted)">📞 ${order.customer_phone || '—'}</div>
          <div style="font-weight:600;margin-top:2px">${order.customer_name}</div>
          <div style="font-size:12px;color:var(--text-secondary);margin-top:2px">📍 ${order.customer_address || 'No address'}</div>
        </div>
        <div style="text-align:right">
          <div class="font-mono fw-700 text-accent" style="font-size:18px">${currency(order.total)}</div>
          <div style="font-size:11px;color:${statusColors[status]};font-weight:700;margin-top:4px">${statusLabels[status]}</div>
        </div>
      </div>
      
      <!-- Delivery Steps -->
      <div style="display:flex;margin:12px 0;position:relative">
        ${steps.map((step, i) => {
          const isDone = i < currentStep;
          const isActive = i === currentStep;
          return `
          <div style="flex:1;display:flex;flex-direction:column;align-items:center;position:relative">
            ${i > 0 ? `<div style="position:absolute;top:11px;left:-50%;width:100%;height:2px;background:${isDone ? 'var(--green)' : 'var(--border)'};z-index:0"></div>` : ''}
            <div style="width:24px;height:24px;border-radius:50%;border:2px solid ${isActive ? statusColors[step] : isDone ? 'var(--green)' : 'var(--border)'};background:${isActive ? statusColors[step] : isDone ? 'var(--green)' : 'var(--bg-tertiary)'};z-index:1;display:flex;align-items:center;justify-content:center;font-size:11px">
              ${isDone ? '✓' : i + 1}
            </div>
            <div style="font-size:10px;color:var(--text-muted);margin-top:4px;text-align:center">${statusLabels[step]}</div>
          </div>`;
        }).join('')}
      </div>
      
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
        <div class="form-group" style="margin:0;flex:1;min-width:120px">
          <input class="form-control" placeholder="Rider name" value="${del.rider_name || ''}" id="rider-${order.id}" style="font-size:12px">
        </div>
        <button class="btn btn-secondary btn-sm" onclick="setDeliveryStatus(${order.id}, 'preparing')" ${status === 'preparing' ? 'style="border-color:var(--yellow);color:var(--yellow)"' : ''}>🍳 Preparing</button>
        <button class="btn btn-secondary btn-sm" onclick="setDeliveryStatus(${order.id}, 'out_for_delivery')" ${status === 'out_for_delivery' ? 'style="border-color:var(--accent);color:var(--accent)"' : ''}>🛵 Out</button>
        <button class="btn btn-success btn-sm" onclick="setDeliveryStatus(${order.id}, 'delivered')">✅ Delivered</button>
      </div>
    </div>`;
  }).join('');
}

async function setDeliveryStatus(orderId, status) {
  const riderInput = document.getElementById(`rider-${orderId}`);
  const riderName = riderInput?.value || '';
  await window.api.updateDeliveryStatus({ order_id: orderId, status, rider_name: riderName });
  toast(`Status updated: ${status.replace('_', ' ')}`, 'success');
  refreshDeliveries();
}
