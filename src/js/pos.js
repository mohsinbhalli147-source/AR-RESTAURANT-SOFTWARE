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
  searchTerm: '',
  timerInterval: null,
};

async function loadPOS() {
  const el = document.getElementById('page-pos');
  el.innerHTML = `
    <div class="pos-layout-pro">
      <div class="pos-cat-sidebar" id="pos-categories">Loading...</div>
      <div class="pos-center">
        <div class="pos-search-bar">
          <input type="text" id="pos-search" placeholder="🔍 Search items..." oninput="onPosSearch(this.value)">
        </div>
        <div class="pos-items-grid" id="pos-items"></div>
      </div>
      <div class="pos-order-panel">
        <div class="pos-order-top" id="pos-order-top">
          <div class="flex-between" style="margin-bottom:8px">
            <div class="pot-title" id="order-title">No Active Order</div>
            <button class="btn btn-primary btn-sm" onclick="startNewOrder()">+ New Order</button>
          </div>
          <div class="pot-meta" id="order-meta"></div>
        </div>
        <div class="pos-table-strip" id="pos-table-strip"></div>
        <div class="pos-cart" id="pos-cart" style="flex:1;overflow-y:auto;padding:8px">
          <div class="cart-empty">
            <span style="font-size:40px">🛒</span>
            <span>Select a table or start a new order</span>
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
  await renderTableStrip();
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

async function renderTableStrip() {
  const el = document.getElementById('pos-table-strip');
  if (!el) return;
  POS.tables = await window.api.getTables();
  const tables = POS.tables.filter(t => t.active);
  el.innerHTML = `<div style="font-size:11px;color:var(--text-muted);align-self:center;margin-right:4px">🪑 TABLES:</div>` +
    tables.map(t => {
      const isActive = POS.currentOrder && POS.currentOrder.table_id === t.id;
      return `<div class="pts-table ${t.status === 'occupied' ? 'occupied' : ''} ${isActive ? 'active' : ''}" onclick="selectTable(${t.id})">
        <div class="pt-num">${t.name.replace('Table ', 'T')}</div>
        <div class="pt-st">${t.status}</div>
      </div>`;
    }).join('');
}

async function selectTable(tableId) {
  // Load existing open order for this table; only create new if none exists
  const existing = await window.api.getOrders({ status: 'open', limit: 200 });
  const open = existing.find(o => o.table_id === tableId);
  if (open) {
    POS.currentOrder = open;
    POS.cart = open.items || [];
    POS.orderType = open.order_type;
    POS.tableId = tableId;
    renderTableStrip();
    renderCart();
    toast(`Loaded existing order ${open.order_number}`, 'info');
  } else {
    // No open order — start the new-order flow prefilled with this table
    POS.tableId = tableId;
    startNewOrder(tableId);
  }
}

function renderCategories() {
  const el = document.getElementById('pos-categories');
  if (!el) return;

  const allBtn = `<button class="cat-side-btn ${!POS.selectedCategoryId ? 'active' : ''}" onclick="selectCategory(null)">
    <span class="cs-icon">🍽️</span><span>All</span>
  </button>`;

  const catBtns = POS.categories.map(c => {
    const count = POS.allItems.filter(i => i.category_id === c.id).length;
    return `<button class="cat-side-btn ${POS.selectedCategoryId === c.id ? 'active' : ''}" onclick="selectCategory(${c.id})" style="${POS.selectedCategoryId === c.id ? `background:${c.color};border-color:${c.color}` : ''}">
      <span class="cs-icon">${c.icon}</span><span>${c.name}</span><span class="cs-count">${count}</span>
    </button>`;
  }).join('');

  el.innerHTML = allBtn + catBtns;
}

function selectCategory(id) {
  POS.selectedCategoryId = id;
  renderCategories();
  renderItems();
}

function onPosSearch(val) {
  POS.searchTerm = val.toLowerCase().trim();
  renderItems();
}

function renderItems() {
  const el = document.getElementById('pos-items');
  if (!el) return;

  let items = POS.selectedCategoryId
    ? POS.allItems.filter(i => i.category_id === POS.selectedCategoryId)
    : POS.allItems;

  if (POS.searchTerm) {
    items = items.filter(i => i.name.toLowerCase().includes(POS.searchTerm));
  }

  if (items.length === 0) {
    el.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:var(--text-muted);padding:40px">No items found</div>';
    return;
  }

  el.innerHTML = items.map(item => {
    const price = item.has_sizes && item.sizes.length > 0
      ? `From ${currency(Math.min(...item.sizes.map(s => s.price)))}`
      : currency(item.base_price);
    return `
    <div class="menu-card-pro" onclick="addItemToCart(${item.id})">
      <span class="mc-emoji">${getCategoryIcon(item.category_id)}</span>
      <span class="mc-name">${item.name}</span>
      <span class="mc-price">${price}</span>
    </div>`;
  }).join('');
}

function getCategoryIcon(catId) {
  const cat = POS.categories.find(c => c.id === catId);
  return cat ? cat.icon : '🍽️';
}

async function startNewOrder(prefillTableId) {
  POS.tables = await window.api.getTables();
  const tableId = prefillTableId || POS.tableId;
  const selTable = POS.tables.find(t => t.id === tableId);

  const tableOptions = POS.tables.filter(t => t.status === 'available' || t.id === tableId).map(t =>
    `<option value="${t.id}" ${t.id === tableId ? 'selected' : ''}>${t.name} (${t.status})</option>`).join('');

  openModal('New Order', `
    <div class="form-group">
      <label>Order Type</label>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:4px">
        <button class="payment-method-btn active" id="ot-dine" onclick="selectOrderType('dine_in')">
          <span class="pm-icon">🪑</span><span class="pm-label">Dine In</span>
        </button>
        <button class="payment-method-btn" id="ot-take" onclick="selectOrderType('takeaway')">
          <span class="pm-icon">🥡</span><span class="pm-label">Takeaway</span>
        </button>
        <button class="payment-method-btn" id="ot-del" onclick="selectOrderType('delivery')">
          <span class="pm-icon">🛵</span><span class="pm-label">Delivery</span>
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
  selectOrderType('dine_in');
}

window.selectOrderType = function(type) {
  POS.orderType = type;
  document.querySelectorAll('#ot-dine, #ot-take, #ot-del').forEach(b => b.classList.remove('active'));
  const map = { dine_in: 'ot-dine', takeaway: 'ot-take', delivery: 'ot-del' };
  document.getElementById(map[type])?.classList.add('active');
  document.getElementById('table-section').style.display = type === 'dine_in' ? '' : 'none';
  document.getElementById('address-section').style.display = type === 'delivery' ? '' : 'none';
};

async function lookupCustomer(phone) {
  if (!phone || phone.length < 5) return;
  try {
    const cust = await window.api.getCustomerByPhone(phone);
    const el = document.getElementById('customer-lookup-result');
    if (cust) {
      el.innerHTML = `<div class="text-sm text-muted" style="margin-top:6px">✓ Found: ${cust.name}</div>`;
      document.getElementById('new-cust-name').value = cust.name;
      if (cust.address) document.getElementById('new-cust-address').value = cust.address;
      POS.customerId = cust.id;
    } else {
      el.innerHTML = `<div class="text-sm text-muted" style="margin-top:6px">New customer</div>`;
      POS.customerId = null;
    }
  } catch (e) { /* ignore */ }
}

async function confirmNewOrder() {
  const orderType = POS.orderType;
  const tableId = orderType === 'dine_in' ? (parseInt(document.getElementById('sel-table').value) || null) : null;
  const customerName = document.getElementById('new-cust-name').value.trim();
  const customerPhone = document.getElementById('new-cust-phone').value.trim();
  const customerAddress = document.getElementById('new-cust-address')?.value.trim() || '';

  const result = await window.api.createOrder({
    order_type: orderType,
    table_id: tableId,
    customer_id: POS.customerId || null,
    customer_name: customerName,
    customer_phone: customerPhone,
    customer_address: customerAddress,
  });

  if (result && result.id) {
    closeModal();
    POS.currentOrder = { id: result.id, order_number: result.order_number, order_type: orderType, table_id: tableId, customer_name: customerName, customer_phone: customerPhone, items: [], subtotal: 0, tax: 0, total: 0, created_at: new Date().toISOString() };
    POS.cart = [];
    renderTableStrip();
    renderCart();
    toast(`Order ${result.order_number} created — add items now`, 'success');
  }
}

// Live timer from order created_at
function startTimer() {
  stopTimer();
  if (!POS.currentOrder || !POS.currentOrder.created_at) return;
  const created = new Date(POS.currentOrder.created_at).getTime();
  const el = document.getElementById('order-timer');
  if (!el) return;
  const tick = () => {
    const secs = Math.floor((Date.now() - created) / 1000);
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    const txt = h > 0 ? `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}` : `${m}:${String(s).padStart(2,'0')}`;
    if (el) {
      el.textContent = txt;
      el.classList.toggle('stale', secs > 1800); // red after 30 min
    }
  };
  tick();
  POS.timerInterval = setInterval(tick, 1000);
}

function stopTimer() {
  if (POS.timerInterval) { clearInterval(POS.timerInterval); POS.timerInterval = null; }
}

async function addItemToCart(itemId) {
  // Add to existing open order — no new order needed each time
  if (!POS.currentOrder) {
    toast('Start or select an order first', 'info');
    return;
  }

  const item = POS.allItems.find(i => i.id === itemId);
  if (!item) return;

  let unitPrice = item.base_price;
  let sizeName = '';
  let extras = [];
  let extrasPrice = 0;

  if (item.has_sizes && item.sizes && item.sizes.length > 0) {
    openModal(`Select Size — ${item.name}`, `
      <div class="payment-methods">
        ${item.sizes.map((s, i) => `
          <button class="payment-method-btn ${i===0?'active':''}" onclick="confirmSize(${itemId}, ${s.price}, '${s.name.replace(/'/g,"\\'")}')">
            <span class="pm-icon" style="font-size:18px">${s.name}</span>
            <span class="pm-label">${currency(s.price)}</span>
          </button>`).join('')}
      </div>
      <div class="form-group mt-12">
        <label>Extras</label>
        <div class="tag-list" id="extras-list">
          ${(item.extras||[]).map((ex,i)=>`<label style="display:flex;gap:6px;align-items:center;font-size:12px;padding:6px 10px;background:var(--bg-tertiary);border-radius:6px;cursor:pointer">
            <input type="checkbox" value="${i}"> ${ex.name} +${currency(ex.price)}</label>`).join('') || '<span class="text-muted text-sm">No extras</span>'}
        </div>
      </div>
      <div class="form-group mt-12">
        <label>Quantity</label>
        <input class="form-control" type="number" id="item-qty" value="1" min="1">
      </div>
      <div style="display:flex;gap:10px;margin-top:16px">
        <button class="btn btn-secondary" style="flex:1" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" style="flex:2" onclick="confirmAddItem(${itemId})">Add to Order</button>
      </div>
    `);
    return;
  }

  // No sizes — direct add
  const qty = 1;
  const total = unitPrice * qty;
  await pushItemsToOrder([{ item_id: itemId, item_name: item.name, size_name: '', unit_price: unitPrice, quantity: qty, extras: [], extras_price: 0, total_price: total, notes: '' }]);
}

window.confirmSize = function(itemId, price, name) {
  // mark selected size visually
  document.querySelectorAll('.payment-method-btn').forEach(b => b.classList.remove('active'));
  event.target.closest('.payment-method-btn').classList.add('active');
  // store selection
  window._selSize = { price, name };
};

window.confirmAddItem = async function(itemId) {
  const item = POS.allItems.find(i => i.id === itemId);
  const qty = parseInt(document.getElementById('item-qty').value) || 1;
  const size = window._selSize || { price: item.base_price, name: '' };
  const extras = [];
  let extrasPrice = 0;
  document.querySelectorAll('#extras-list input[type=checkbox]:checked').forEach(cb => {
    const ex = item.extras[parseInt(cb.value)];
    extras.push(ex);
    extrasPrice += ex.price;
  });
  const unitPrice = size.price;
  const total = (unitPrice + extrasPrice) * qty;
  window._selSize = null;
  await pushItemsToOrder([{ item_id: itemId, item_name: item.name, size_name: size.name, unit_price: unitPrice, quantity: qty, extras, extras_price: extrasPrice, total_price: total, notes: '' }]);
  closeModal();
};

async function pushItemsToOrder(items) {
  const result = await window.api.addOrderItems({ order_id: POS.currentOrder.id, items });
  if (result && result.success) {
    const order = await window.api.getOrder(POS.currentOrder.id);
    POS.cart = order.items;
    POS.currentOrder = { ...POS.currentOrder, ...order };
    renderCart();
    toast('Items added to order', 'success');
  } else {
    toast('Failed to add items', 'error');
  }
}

function renderCart() {
  const cartEl = document.getElementById('pos-cart');
  const summaryEl = document.getElementById('pos-summary');
  const actionsEl = document.getElementById('pos-actions');
  const titleEl = document.getElementById('order-title');
  const metaEl = document.getElementById('order-meta');

  if (!POS.currentOrder) {
    titleEl.textContent = 'No Active Order';
    metaEl.innerHTML = '';
    cartEl.innerHTML = `<div class="cart-empty"><span style="font-size:40px">🛒</span><span>Select a table or start a new order</span></div>`;
    summaryEl.style.display = 'none';
    actionsEl.style.display = 'none';
    stopTimer();
    return;
  }

  titleEl.textContent = `Order #${POS.currentOrder.order_number}`;

  const typeIcons = { dine_in: '🪑', takeaway: '🥡', delivery: '🛵' };
  metaEl.innerHTML = `
    <span class="live-timer" id="order-timer"><span class="lt-dot"></span>0:00</span>
    <span class="badge-blue">${typeIcons[POS.currentOrder.order_type]} ${POS.currentOrder.order_type.replace('_',' ')}</span>
    ${POS.currentOrder.table_id ? `<span class="badge-blue">🪑 Table ${POS.currentOrder.table_id}</span>` : ''}
    ${POS.currentOrder.customer_name ? `<span class="badge-green">👤 ${POS.currentOrder.customer_name}</span>` : ''}
  `;
  startTimer();

  if (!POS.cart || POS.cart.length === 0) {
    cartEl.innerHTML = `<div class="cart-empty"><span style="font-size:30px">🛒</span><span style="font-size:13px">Add items from the menu</span></div>`;
  } else {
    cartEl.innerHTML = POS.cart.map(item => {
      const extrasText = item.extras ? (() => { try { const e = JSON.parse(item.extras); return e.map(x => x.name).join(', '); } catch { return ''; } })() : '';
      return `
      <div class="cart-item ${!item.printed ? 'is-new' : ''}">
        <div style="flex:1;min-width:0">
          <div class="cart-item-name">${item.item_name} ${item.printed ? '<span class="printed-tag">printed</span>' : '<span class="new-tag">NEW</span>'}</div>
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
  if (newQty < 1) { removeCartItem(itemId); return; }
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
  // refresh cart to update printed tags
  const updated = await window.api.getOrder(POS.currentOrder.id);
  POS.cart = updated.items;
  POS.currentOrder = { ...POS.currentOrder, ...updated };
  renderCart();
  toast(`${unprintedItems.length} new item(s) sent to kitchen printer`, 'success');
}

function addMoreItems() {
  toast('Select items from the menu to add to this order', 'info');
  document.getElementById('pos-search')?.focus();
}

async function cancelCurrentOrder() {
  if (!POS.currentOrder) return;
  if (confirm('Cancel this order?')) {
    await window.api.cancelOrder(POS.currentOrder.id);
    POS.currentOrder = null;
    POS.cart = [];
    renderTableStrip();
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

    const receiptHTML = buildReceipt(order, APP.settings);
    await window.api.print(receiptHTML);

    toast(`Payment complete! Change: ${currency(result.change)}`, 'success');
    POS.currentOrder = null;
    POS.cart = [];
    stopTimer();
    renderTableStrip();
    renderCart();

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

