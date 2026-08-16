async function loadInventory() {
  const el = document.getElementById('page-inventory');
  el.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-title">Inventory</div>
        <div class="page-subtitle">Track raw materials and stock levels</div>
      </div>
      <button class="btn btn-primary" onclick="editInventoryItem(null)">+ Add Item</button>
    </div>
    <div class="card">
      <div id="inventory-list">Loading...</div>
    </div>
  `;
  await refreshInventory();
}

async function refreshInventory() {
  const items = await window.api.getInventory();
  const el = document.getElementById('inventory-list');
  if (!el) return;
  
  if (items.length === 0) {
    el.innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-muted)">No inventory items yet</div>';
    return;
  }
  
  el.innerHTML = `
    <div style="display:flex;gap:12px;margin-bottom:16px;flex-wrap:wrap">
      <div class="stat-card" style="flex:1;min-width:140px">
        <span class="stat-icon">📦</span>
        <span class="stat-label">Total Items</span>
        <span class="stat-value">${items.length}</span>
      </div>
      <div class="stat-card" style="flex:1;min-width:140px;border-color:var(--red)">
        <span class="stat-icon">⚠️</span>
        <span class="stat-label">Low Stock</span>
        <span class="stat-value" style="color:var(--red)">${items.filter(i => i.quantity <= i.min_quantity).length}</span>
      </div>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr><th>Item</th><th>Unit</th><th>In Stock</th><th>Min Level</th><th>Status</th><th>Cost/Unit</th><th>Actions</th></tr>
        </thead>
        <tbody>
          ${items.map(i => {
            const isLow = i.quantity <= i.min_quantity;
            return `<tr>
              <td><b>${i.name}</b></td>
              <td>${i.unit}</td>
              <td class="font-mono ${isLow ? 'text-red fw-700' : ''}">${i.quantity}</td>
              <td class="font-mono">${i.min_quantity}</td>
              <td>${isLow ? '<span class="badge badge-red">⚠️ Low</span>' : '<span class="badge badge-green">OK</span>'}</td>
              <td class="font-mono">${currency(i.cost_per_unit)}</td>
              <td>
                <div style="display:flex;gap:4px">
                  <button class="btn btn-success btn-sm" onclick="addStockModal(${i.id}, '${i.name}', '${i.unit}')">+ Stock</button>
                  <button class="btn btn-secondary btn-sm" onclick="editInventoryItem(${i.id})">Edit</button>
                  <button class="btn btn-danger btn-sm" onclick="deleteInventoryItem(${i.id})">Del</button>
                </div>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
}

async function editInventoryItem(id) {
  const items = await window.api.getInventory();
  const item = id ? items.find(i => i.id === id) : null;
  
  openModal(item ? 'Edit Inventory Item' : 'Add Inventory Item', `
    <div class="form-group"><label>Name *</label><input class="form-control" id="inv-name" value="${item?.name || ''}"></div>
    <div class="form-row mt-12">
      <div class="form-group"><label>Unit</label>
        <select class="form-control" id="inv-unit">
          ${['pcs','kg','g','litre','ml','box','bottle','pack'].map(u => `<option value="${u}" ${item?.unit === u ? 'selected' : ''}>${u}</option>`).join('')}
        </select>
      </div>
      <div class="form-group"><label>Current Stock</label><input class="form-control" type="number" id="inv-qty" value="${item?.quantity || 0}" min="0"></div>
    </div>
    <div class="form-row mt-12">
      <div class="form-group"><label>Min Level (Alert)</label><input class="form-control" type="number" id="inv-min" value="${item?.min_quantity || 10}" min="0"></div>
      <div class="form-group"><label>Cost Per Unit</label><input class="form-control" type="number" id="inv-cost" value="${item?.cost_per_unit || 0}" min="0" step="0.01"></div>
    </div>
    <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:20px">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveInventoryItem(${id || 'null'})">Save</button>
    </div>
  `);
}

async function saveInventoryItem(id) {
  const data = {
    id: id || null,
    name: document.getElementById('inv-name').value.trim(),
    unit: document.getElementById('inv-unit').value,
    quantity: parseFloat(document.getElementById('inv-qty').value || 0),
    min_quantity: parseFloat(document.getElementById('inv-min').value || 0),
    cost_per_unit: parseFloat(document.getElementById('inv-cost').value || 0),
  };
  if (!data.name) { toast('Name required', 'error'); return; }
  
  await window.api.saveInventory(data);
  closeModal();
  toast('Inventory item saved', 'success');
  refreshInventory();
}

async function deleteInventoryItem(id) {
  if (!confirm('Delete this inventory item?')) return;
  await window.api.deleteInventory(id);
  toast('Deleted', 'success');
  refreshInventory();
}

function addStockModal(id, name, unit) {
  openModal(`Add Stock — ${name}`, `
    <div class="form-group"><label>Quantity to Add (${unit})</label><input class="form-control" type="number" id="add-stock-qty" value="0" min="0.01" step="0.01" autofocus></div>
    <div class="form-group mt-12"><label>Notes (optional)</label><input class="form-control" id="add-stock-notes" placeholder="e.g. Morning delivery"></div>
    <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:20px">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-success" onclick="confirmAddStock(${id})">Add Stock</button>
    </div>
  `);
}

async function confirmAddStock(id) {
  const qty = parseFloat(document.getElementById('add-stock-qty').value);
  const notes = document.getElementById('add-stock-notes').value;
  if (!qty || qty <= 0) { toast('Enter valid quantity', 'error'); return; }
  
  await window.api.addStock({ id, quantity: qty, notes });
  closeModal();
  toast('Stock added successfully', 'success');
  refreshInventory();
}
