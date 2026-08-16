// POS State
window.POS = {
  currentOrder: null,
  cart: [],
  selectedCategoryId: null,
  allItems: [],
  categories: [],
  tables: [],
  orderType: 'dine_in',
  tableId: null,
  customerId: null,
  customerName: '',
  customerPhone: '',
  customerAddress: '',
};

async function loadPOS() {
  const el = document.getElementById('page-pos');
  el.innerHTML = `
    <div class="pos-layout" style="height:calc(100vh - var(--titlebar-height))">
      <div class="pos-left">
        <div class="pos-categories" id="pos-categories">Loading...</div>
        <div class="pos-items" id="pos-items"></div>
      </div>
      <div class="pos-right">
        <div class="pos-order-header" id="pos-order-header">
          <div class="flex-between" style="margin-bottom:8px">
            <div style="font-weight:700;font-size:14px" id="order-title">No Active Order</div>
            <button class="btn btn-primary btn-sm" onclick="startNewOrder()">+ New Order</button>
          </div>
          <div class="order-meta" id="order-meta"></div>
        </div>
        <div class="pos-cart" id="pos-cart">
          <div class="cart-empty">
            <span style="font-size:40px">🛒</span>
            <span>Start a new order</span>
          </div>
        </div>
        <div class="pos-summary" id="pos-summary" style="display:none">
          <div class="summary-row"><span class="text-muted">Subtotal</span><span class="font-mono" id="s-subtotal">0</span></div>
          <div class="summary-row" id="s-tax-row" style="display:none"><span class="text-muted">Tax</span><span class="font-mono" id="s-tax">0</span></div>
          <div class="summary-row" style="margin-top:6px;padding-top:6px;border-top:1px solid var(--border)">
            <span style="font-weight:700">TOTAL</span>
            <span class="summary-total" id="s-total">0</span>
          </div>
        </div>
        <div class="pos-actions" id="pos-actions" style="display:none">
          <button class="btn btn-secondary" onclick="printKitchenSlip()">🖨️ Kitchen Slip</button>
          <button class="btn btn-secondary" onclick="addMoreItems()">➕ Add Items</button>
          <button class="btn btn-danger btn-sm" onclick="cancelCurrentOrder()">✕ Cancel</button>
          <button class="btn btn-success" onclick="openPaymentModal()">💳 Pay</button>
        </div>
      </div>
    </div>
  `;
  
  await refreshPOSData();
  if (POS.currentOrder) renderCart();
}

async function refreshPOSData() {
  const [categories, allItems] = await Promise.all([
    window.api.getCategories(),
    window.api.getMenuItems()
  ]);
  
  POS.categories = categories.filter(c => c.active);
  POS.allItems = allItems.filter(i => i.active);
  
  renderCategories();
  renderItems();
}

function renderCategories() {
  const el = document.getElementById('pos-categories');
  if (!el) return;
  
  const allBtn = `<button class="cat-btn ${!POS.selectedCategoryId ? 'active' : ''}" onclick="selectCategory(null)">
    <span class="cat-icon">🍽️</span>
    <span class="cat-label">All</span>
  </button>`;
  
  const catBtns = POS.categories.map(c => `
    <button class="cat-btn ${POS.selectedCategoryId === c.id ? 'active' : ''}" onclick="selectCategory(${c.id})" style="${POS.selectedCategoryId === c.id ? `background:${c.color};border-color:${c.color}` : ''}">
      <span class="cat-icon">${c.icon}</span>
      <span class="cat-label">${c.name}</span>
    </button>`).join('');
  
  el.innerHTML = allBtn + catBtns;
}

function selectCategory(id) {
  POS.selectedCategoryId = id;
  renderCategories();
  renderItems();
}

function renderItems() {
  const el = document.getElementById('pos-items');
  if (!el) return;
  
  const items = POS.selectedCategoryId 
    ? POS.allItems.filter(i => i.category_id === POS.selectedCategoryId)
    : POS.allItems;
  
  if (items.length === 0) {
    el.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:var(--text-muted);padding:40px">No items in this category</div>';
    return;
  }
  
  el.innerHTML = items.map(item => {
    const price = item.has_sizes && item.sizes.length > 0 ? `From ${currency(Math.min(...item.sizes.map(s => s.price)))}` : currency(item.base_price);
    return `
    <div class="menu-card" onclick="addItemToCart(${item.id})">
      <span class="item-emoji">${getCategoryIcon(item.category_id)}</span>
      <span class="item-name">${item.name}</span>
      <span class="item-price">${price}</span>
    </div>`;
  }).join('');
}

function getCategoryIcon(catId) {
  const cat = POS.categories.find(c => c.id === catId);
  return cat ? cat.icon : '🍽️';
}

async function startNewOrder() {
  const tables = await window.api.getTables();
  POS.tables = tables;
  
  const tableOptions = tables.filter(t => t.status === 'available').map(t => 
    `<option value="${t.id}">${t.name}</option>`).join('');
  
  openModal('New Order', `
    <div class="form-group">
      <label>Order Type</label>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:4px">
        <button class="payment-method-btn active" id="ot-dine" onclick="selectOrderType('dine_in')">
          <span class="pm-icon">🪑</span>
          <span class="pm-label">Dine In</span>
        </button>
        <button class="payment-method-btn" id="ot-take" onclick="selectOrderType('takeaway')">
          <span class="pm-icon">🥡</span>
          <span class="pm-label">Takeaway</span>
        </button>
        <button class="payment-method-btn" id="ot-del" onclick="selectOrderType('delivery')">
          <span class="pm-icon">🛵</span>
          <span class="pm-label">Delivery</span>
        </button>
      </div>
    </div>
    
    <div id="table-section" class="form-group mt-12">
      <label>Select Table</label>
      <select class="form-control" id="sel-table">
        <option value="">-- No Table --</option>
        ${tableOptions}
      </select>
    </div>
    
    <div id="customer-section" class="mt-12">
      <div class="form-group">
        <label>Customer Phone (optional)</label>
        <div style="display:flex;gap:8px">
          <input class="form-control" type="text" id="new-cust-phone" placeholder="Phone number" oninput="lookupCustomer(this.value)">
          <button class="btn btn-secondary btn-sm" onclick="lookupCustomer(document.getElementById('new-cust-phone').value)">🔍</button>
        </div>
      </div>
      <div id="customer-lookup-result"></div>
      <div class="form-group mt-12">
        <label>Customer Name</label>
        <input class="form-control" type="text" id="new-cust-name" placeholder="Customer name">
      </div>
      <div id="address-section" style="display:none">
        <div class="form-group mt-12">
          <label>Delivery Address</label>
          <textarea class="form-control" id="new-cust-address" placeholder="Full address" rows="2"></textarea>
        </div>
      </div>
    </div>
    
    <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:20px">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="confirmNewOrder()">Create Order</button>
    </div>
  `);
  
  POS.orderType = 'dine_in';
}

function selectOrderType(type) {
  POS.orderType = type;
  document.querySelectorAll('#ot-dine, #ot-take, #ot-del').forEach(b => b.classList.remove('active'));
  const map = { dine_in: 'ot-dine', takeaway: 'ot-take', delivery: 'ot-del' };
  document.getElementById(map[type])?.classList.add('active');
  
  document.getElementById('table-section').style.display = type === 'dine_in' ? '' : 'none';
  document.getElementById('address-section').style.display = type === 'delivery' ? '' : 'none';
}

async function lookupCustomer(phone) {
  if (!phone || phone.length < 5) return;
  const cust = await window.api.getCustomerByPhone(phone);
  const el = document.getElementById('customer-lookup-result');
  if (cust) {
    el.innerHTML = `<div style="background:var(--accent-glow);border:1px solid var(--accent);border-radius:8px;padding:10px;margin-top:8px">
      <div style="font-weight:700;color:var(--accent)">✅ Returning Customer</div>
      <div style="font-size:13px;margin-top:4px">${cust.name} | ${cust.total_orders} orders | ${currency(cust.total_spent)} spent</div>
    </div>`;
    document.getElementById('new-cust-name').value = cust.name;
    if (cust.address) document.getElementById('new-cust-address').value = cust.address;
    POS._foundCustomer = cust;
  } else {
    el.innerHTML = `<div style="color:var(--text-muted);font-size:12px;margin-top:4px">New customer</div>`;
    POS._foundCustomer = null;
  }
}

async function confirmNewOrder() {
  const phone = document.getElementById('new-cust-phone')?.value?.trim();
  const name = document.getElementById('new-cust-name')?.value?.trim();
  const address = document.getElementById('new-cust-address')?.value?.trim();
  const tableId = document.getElementById('sel-table')?.value;
  
  let customerId = null;
  if (phone || name) {
    if (POS._foundCustomer) {
      customerId = POS._foundCustomer.id;
    } else if (phone || name) {
      const res = await window.api.saveCustomer({ name: name || 'Guest', phone: phone || null, address: address || '' });
      customerId = res.id;
    }
  }
  
  const result = await window.api.createOrder({
    order_type: POS.orderType,
    table_id: tableId ? parseInt(tableId) : null,
    customer_id: customerId,
    customer_name: name || '',
    customer_phone: phone || '',
    customer_address: address || '',
  });
  
  if (result.success) {
    POS.currentOrder = { id: result.id, order_number: result.order_number, order_type: POS.orderType, table_id: tableId ? parseInt(tableId) : null, customer_name: name || '', customer_phone: phone || '' };
    POS.cart = [];
    closeModal();
    renderCart();
    toast('Order created: #' + result.order_number, 'success');
  }
}

async function addItemToCart(itemId) {
  if (!POS.currentOrder) {
    toast('Please create an order first', 'error');
    return;
  }
  
  const item = POS.allItems.find(i => i.id === itemId);
  if (!item) return;
  
  // If item has sizes, show size picker
  if (item.has_sizes && item.sizes.length > 0) {
    showSizePicker(item);
    return;
  }
  
  // If item has extras
  if (item.extras && item.extras.length > 0) {
    showExtrasPicker(item, null, item.base_price);
    return;
  }
  
  // Direct add
  await addToCartFinal(item, null, item.base_price, []);
}

function showSizePicker(item) {
  const sizeButtons = item.sizes.map(s => `
    <button class="payment-method-btn" onclick="selectSize(${item.id}, ${s.id}, '${s.name}', ${s.price})">
      <span class="pm-icon" style="font-size:18px">${s.name}</span>
      <span class="pm-label">${currency(s.price)}</span>
    </button>`).join('');
  
  openModal(`Select Size — ${item.name}`, `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:10px">
      ${sizeButtons}
    </div>
    <div style="margin-top:16px;text-align:right">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
    </div>
  `);
  
  window._pendingItem = item;
}

function selectSize(itemId, sizeId, sizeName, sizePrice) {
  const item = window._pendingItem;
  closeModal();
  
  if (item.extras && item.extras.length > 0) {
    showExtrasPicker(item, sizeName, sizePrice);
  } else {
    addToCartFinal(item, sizeName, sizePrice, []);
  }
}

function showExtrasPicker(item, sizeName, basePrice) {
  const selectedExtras = [];
  
  const extraRows = item.extras.map(ex => `
    <label style="display:flex;align-items:center;gap:10px;padding:8px;background:var(--bg-tertiary);border-radius:8px;cursor:pointer">
      <input type="checkbox" onchange="toggleExtra(this, ${ex.id}, '${ex.name}', ${ex.price})" style="width:16px;height:16px;accent-color:var(--accent)">
      <span style="flex:1">${ex.name}</span>
      <span style="color:var(--accent);font-weight:700">+${currency(ex.price)}</span>
    </label>`).join('');
  
  openModal(`Extras — ${item.name}`, `
    <p style="color:var(--text-muted);margin-bottom:12px;font-size:13px">Select optional extras:</p>
    <div style="display:flex;flex-direction:column;gap:6px" id="extras-list">
      ${extraRows}
    </div>
    <div style="margin-top:16px;display:flex;gap:10px;justify-content:flex-end">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="confirmExtras(${item.id}, '${sizeName || ''}', ${basePrice})">Add to Order</button>
    </div>
  `);
  
  window._pendingItem = item;
  window._selectedExtras = [];
}

window.toggleExtra = function(checkbox, id, name, price) {
  if (!window._selectedExtras) window._selectedExtras = [];
  if (checkbox.checked) {
    window._selectedExtras.push({ id, name, price });
  } else {
    window._selectedExtras = window._selectedExtras.filter(e => e.id !== id);
  }
};

async function confirmExtras(itemId, sizeName, basePrice) {
  const item = POS.allItems.find(i => i.id === itemId);
  const extras = window._selectedExtras || [];
  closeModal();
  await addToCartFinal(item, sizeName || null, basePrice, extras);
}

async function addToCartFinal(item, sizeName, price, extras) {
  const extrasPrice = extras.reduce((s, e) => s + e.price, 0);
  const totalPrice = price + extrasPrice;
  
  const cartItem = {
    item_id: item.id,
    item_name: item.name,
    size_name: sizeName,
    unit_price: price,
    quantity: 1,
    extras: extras,
    extras_price: extrasPrice,
    total_price: totalPrice,
  };
  
  const result = await window.api.addOrderItems({ order_id: POS.currentOrder.id, items: [cartItem] });
  if (result.success) {
    // Refresh order from DB
    const order = await window.api.getOrder(POS.currentOrder.id);
    POS.cart = order.items;
    POS.currentOrder = { ...POS.currentOrder, ...order };
    renderCart();
  }
}

function renderCart() {
  const headerEl = document.getElementById('pos-order-header');
  const cartEl = document.getElementById('pos-cart');
  const summaryEl = document.getElementById('pos-summary');
  const actionsEl = document.getElementById('pos-actions');
  if (!cartEl) return;
  
  if (!POS.currentOrder) {
    document.getElementById('order-title').textContent = 'No Active Order';
    document.getElementById('order-meta').innerHTML = '';
    cartEl.innerHTML = `<div class="cart-empty"><span style="font-size:40px">🛒</span><span>Start a new order</span></div>`;
    summaryEl.style.display = 'none';
    actionsEl.style.display = 'none';
    return;
  }
  
  document.getElementById('order-title').textContent = `Order #${POS.currentOrder.order_number}`;
  
  const typeBadgeColors = { dine_in: 'var(--accent)', takeaway: 'var(--blue)', delivery: 'var(--purple)' };
  document.getElementById('order-meta').innerHTML = `
    <span class="badge" style="background:${typeBadgeColors[POS.currentOrder.order_type]}22;color:${typeBadgeColors[POS.currentOrder.order_type]}">${orderTypeLabel(POS.currentOrder.order_type)}</span>
    ${POS.currentOrder.customer_name ? `<span style="font-size:12px;color:var(--text-muted)">👤 ${POS.currentOrder.customer_name}</span>` : ''}
    ${POS.currentOrder.table_id ? `<span class="badge badge-blue">🪑 Table ${POS.currentOrder.table_id}</span>` : ''}
  `;
  
  if (!POS.cart || POS.cart.length === 0) {
    cartEl.innerHTML = `<div class="cart-empty"><span style="font-size:30px">🛒</span><span style="font-size:13px">Add items from menu</span></div>`;
  } else {
    cartEl.innerHTML = POS.cart.map(item => {
      const extrasText = item.extras ? (() => { try { const e = JSON.parse(item.extras); return e.map(x => x.name).join(', '); } catch { return ''; } })() : '';
      return `
      <div class="cart-item">
        <div style="flex:1;min-width:0">
          <div class="cart-item-name">${item.item_name}</div>
          ${item.size_name ? `<div class="cart-item-size">${item.size_name}</div>` : ''}
          ${extrasText ? `<div class="cart-item-extras">+${extrasText}</div>` : ''}
        </div>
        <div class="cart-qty-btns">
          <button class="qty-btn" onclick="changeQty(${item.id}, ${item.quantity - 1})">−</button>
          <span class="qty-display">${item.quantity}</span>
          <button class="qty-btn" onclick="changeQty(${item.id}, ${item.quantity + 1})">+</button>
        </div>
        <span class="cart-item-price">${currency(item.total_price)}</span>
        <button class="remove-item-btn" onclick="removeCartItem(${item.id})">✕</button>
      </div>`;
    }).join('');
  }
  
  // Update summary
  const subtotal = POS.currentOrder.subtotal || 0;
  const tax = POS.currentOrder.tax || 0;
  const total = POS.currentOrder.total || 0;
  
  document.getElementById('s-subtotal').textContent = currency(subtotal);
  document.getElementById('s-tax').textContent = currency(tax);
  document.getElementById('s-tax-row').style.display = tax > 0 ? '' : 'none';
  document.getElementById('s-total').textContent = currency(total);
  
  summaryEl.style.display = '';
  actionsEl.style.display = '';
}

async function changeQty(itemId, newQty) {
  if (newQty < 1) {
    removeCartItem(itemId);
    return;
  }
  await window.api.updateOrderItemQty({ id: itemId, quantity: newQty });
  const order = await window.api.getOrder(POS.currentOrder.id);
  POS.cart = order.items;
  POS.currentOrder = { ...POS.currentOrder, ...order };
  renderCart();
}

async function removeCartItem(itemId) {
  await window.api.removeOrderItem(itemId);
  const order = await window.api.getOrder(POS.currentOrder.id);
  POS.cart = order.items;
  POS.currentOrder = { ...POS.currentOrder, ...order };
  renderCart();
}

async function printKitchenSlip() {
  if (!POS.currentOrder) return;
  const order = await window.api.getOrder(POS.currentOrder.id);
  const unprintedItems = order.items.filter(i => !i.printed);
  
  if (unprintedItems.length === 0) {
    toast('No new items to print', 'info');
    return;
  }
  
  const slip = buildKitchenSlip(order, unprintedItems, APP.settings);
  await window.api.print(slip);
  await window.api.markItemsPrinted(POS.currentOrder.id);
  toast('Kitchen slip sent to printer', 'success');
}

function addMoreItems() {
  // Just focus on menu area - already there
  toast('Select items from the menu to add', 'info');
}

async function cancelCurrentOrder() {
  if (!POS.currentOrder) return;
  if (confirm('Cancel this order?')) {
    await window.api.cancelOrder(POS.currentOrder.id);
    POS.currentOrder = null;
    POS.cart = [];
    renderCart();
    toast('Order cancelled', 'info');
  }
}

function openPaymentModal() {
  if (!POS.currentOrder || !POS.cart.length) {
    toast('No items in order', 'error');
    return;
  }
  
  const total = POS.currentOrder.total || 0;
  
  openModal('Complete Payment', `
    <div style="text-align:center;margin-bottom:16px">
      <div style="font-size:14px;color:var(--text-muted)">Order #${POS.currentOrder.order_number}</div>
      <div style="font-size:36px;font-weight:800;color:var(--accent);font-family:var(--font-mono)">${currency(total)}</div>
    </div>
    
    <div class="form-group">
      <label>Discount</label>
      <input class="form-control" type="number" id="pay-discount" value="0" min="0" oninput="updatePayCalc()">
    </div>
    
    <div style="font-size:13px;color:var(--text-muted);margin:8px 0">Payment Method</div>
    <div class="payment-methods">
      <button class="payment-method-btn active" id="pm-cash" onclick="selectPM('cash')">
        <span class="pm-icon">💵</span><span class="pm-label">Cash</span>
      </button>
      <button class="payment-method-btn" id="pm-online" onclick="selectPM('online')">
        <span class="pm-icon">📱</span><span class="pm-label">Online</span>
      </button>
      <button class="payment-method-btn" id="pm-bank" onclick="selectPM('bank')">
        <span class="pm-icon">🏦</span><span class="pm-label">Bank Transfer</span>
      </button>
      <button class="payment-method-btn" id="pm-wallet" onclick="selectPM('wallet')">
        <span class="pm-icon">💳</span><span class="pm-label">Wallet</span>
      </button>
    </div>
    
    <div class="form-group mt-12">
      <label>Amount Received</label>
      <input class="form-control" type="number" id="pay-amount" value="${total}" min="0" step="1" oninput="updatePayCalc()">
    </div>
    
    <div class="change-display" id="change-display">
      <div style="font-size:12px;color:var(--text-muted)">Change</div>
      <div class="change-amount" id="change-val">${currency(0)}</div>
    </div>
    
    <div style="display:flex;gap:10px;margin-top:16px">
      <button class="btn btn-secondary" style="flex:1" onclick="closeModal()">Cancel</button>
      <button class="btn btn-success" style="flex:2" onclick="processPayment()">✓ Complete Payment</button>
    </div>
  `);
  
  window._selectedPM = 'cash';
}

window.selectPM = function(method) {
  window._selectedPM = method;
  document.querySelectorAll('.payment-method-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(`pm-${method}`)?.classList.add('active');
};

window.updatePayCalc = function() {
  const total = POS.currentOrder.total || 0;
  const discount = parseFloat(document.getElementById('pay-discount')?.value || 0);
  const finalTotal = Math.max(0, total - discount);
  const paid = parseFloat(document.getElementById('pay-amount')?.value || 0);
  const change = Math.max(0, paid - finalTotal);
  const changeEl = document.getElementById('change-val');
  if (changeEl) {
    changeEl.textContent = currency(change);
    changeEl.style.color = change > 0 ? 'var(--green)' : 'var(--text-muted)';
  }
};

async function processPayment() {
  const discount = parseFloat(document.getElementById('pay-discount')?.value || 0);
  const paid = parseFloat(document.getElementById('pay-amount')?.value || 0);
  const total = Math.max(0, (POS.currentOrder.total || 0) - discount);
  
  if (paid < total) {
    toast('Amount paid is less than total', 'error');
    return;
  }
  
  const result = await window.api.completePayment({
    order_id: POS.currentOrder.id,
    payment_method: window._selectedPM,
    amount_paid: paid,
    discount: discount,
  });
  
  if (result.success) {
    closeModal();
    const order = await window.api.getOrder(POS.currentOrder.id);
    
    // Print receipt
    const receiptHTML = buildReceipt(order, APP.settings);
    await window.api.print(receiptHTML);
    
    toast(`Payment complete! Change: ${currency(result.change)}`, 'success');
    POS.currentOrder = null;
    POS.cart = [];
    renderCart();
    
    // Show WhatsApp option if phone available
    if (order.customer_phone) {
      setTimeout(() => {
        if (confirm('Send bill via WhatsApp?')) {
          const msg = buildWhatsAppMessage(order, APP.settings);
          window.api.openWhatsapp({ phone: order.customer_phone, message: msg });
        }
      }, 500);
    }
  }
}
