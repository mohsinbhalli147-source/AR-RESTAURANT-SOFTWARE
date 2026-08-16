async function loadSettings() {
  const el = document.getElementById('page-settings');
  el.innerHTML = `<div style="text-align:center;padding:40px;color:var(--text-muted)">Loading...</div>`;
  
  const s = await window.api.getSettings();
  
  el.innerHTML = `
    <div class="page-header">
      <div><div class="page-title">Settings</div><div class="page-subtitle">Configure your restaurant</div></div>
      <button class="btn btn-primary" onclick="saveSettingsForm()">💾 Save Settings</button>
    </div>
    
    <div class="grid-2" style="gap:16px;align-items:start">
      <!-- Restaurant Info -->
      <div class="card">
        <div class="card-title">🏪 Restaurant Info</div>
        <div class="form-group"><label>Restaurant Name</label><input class="form-control" id="set-name" value="${s.restaurant_name || ''}"></div>
        <div class="form-group mt-12"><label>Address</label><input class="form-control" id="set-address" value="${s.restaurant_address || ''}"></div>
        <div class="form-group mt-12"><label>Phone</label><input class="form-control" id="set-phone" value="${s.restaurant_phone || ''}"></div>
        <div class="form-group mt-12"><label>Receipt Footer Message</label><textarea class="form-control" id="set-footer" rows="2">${s.receipt_footer || ''}</textarea></div>
      </div>
      
      <!-- Financial Settings -->
      <div class="card">
        <div class="card-title">💰 Financial</div>
        <div class="form-group"><label>Currency Symbol</label>
          <input class="form-control" id="set-currency" value="${s.currency || 'Rs.'}">
        </div>
        <div class="form-group mt-12"><label>Tax Rate (%)</label>
          <input class="form-control" type="number" id="set-tax" value="${s.tax_rate || 0}" min="0" max="100" step="0.1">
          <small style="color:var(--text-muted);font-size:11px">Set to 0 to disable tax</small>
        </div>
      </div>
    </div>
    
    <!-- Backup / Restore -->
    <div class="card mt-16" style="margin-top:16px">
      <div class="card-title">💾 Database Backup & Restore</div>
      <p style="color:var(--text-secondary);font-size:13px;margin-bottom:16px">Backup your entire database or restore from a previous backup. Keep backups safe!</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn btn-primary" onclick="doBackup()">⬆️ Backup Database</button>
        <button class="btn btn-secondary" onclick="doRestore()">⬇️ Restore Database</button>
      </div>
    </div>
    
    <!-- Table Management -->
    <div class="card mt-16" style="margin-top:16px">
      <div class="flex-between mb-12">
        <div class="card-title" style="margin:0">🪑 Table Management</div>
        <button class="btn btn-primary btn-sm" onclick="addTable()">+ Add Table</button>
      </div>
      <div id="tables-grid-settings" class="tables-grid"></div>
    </div>
  `;
  
  loadTablesSettings();
}

async function saveSettingsForm() {
  const data = {
    restaurant_name: document.getElementById('set-name').value.trim(),
    restaurant_address: document.getElementById('set-address').value.trim(),
    restaurant_phone: document.getElementById('set-phone').value.trim(),
    receipt_footer: document.getElementById('set-footer').value.trim(),
    currency: document.getElementById('set-currency').value.trim(),
    tax_rate: document.getElementById('set-tax').value,
  };
  
  await window.api.saveSettings(data);
  APP.settings = { ...APP.settings, ...data };
  document.getElementById('app-title').textContent = data.restaurant_name || 'MAXRO POS';
  toast('Settings saved successfully', 'success');
}

async function doBackup() {
  const res = await window.api.backupDb();
  if (res.success) toast('Backup saved successfully', 'success');
  else toast('Backup cancelled', 'info');
}

async function doRestore() {
  if (!confirm('Restore database? This will overwrite all current data!')) return;
  const res = await window.api.restoreDb();
  if (res.success) {
    toast('Database restored. Please restart the app.', 'success');
  } else {
    toast('Restore cancelled', 'info');
  }
}

async function loadTablesSettings() {
  const tables = await window.api.getTables();
  const el = document.getElementById('tables-grid-settings');
  if (!el) return;
  
  el.innerHTML = tables.map(t => `
    <div class="table-card ${t.status || 'available'}">
      <div class="t-icon">🪑</div>
      <div class="t-name">${t.name}</div>
      <div class="t-status">${(t.status || 'available').replace('_', ' ')}</div>
      <div style="display:flex;gap:4px;margin-top:8px;justify-content:center">
        <button class="btn btn-secondary btn-sm" onclick="editTableModal(${t.id}, '${t.name}', ${t.capacity})" style="font-size:11px;padding:4px 8px">Edit</button>
        <button class="btn btn-danger btn-sm" onclick="deleteTableItem(${t.id})" style="font-size:11px;padding:4px 8px">Del</button>
      </div>
    </div>`).join('');
}

function addTable() {
  editTableModal(null, '', 4);
}

function editTableModal(id, name, capacity) {
  openModal(id ? 'Edit Table' : 'Add Table', `
    <div class="form-group"><label>Table Name *</label><input class="form-control" id="tbl-name" value="${name || ''}"></div>
    <div class="form-group mt-12"><label>Capacity (seats)</label><input class="form-control" type="number" id="tbl-cap" value="${capacity || 4}" min="1"></div>
    <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:20px">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveTable(${id || 'null'})">Save</button>
    </div>
  `);
}

async function saveTable(id) {
  const data = {
    id: id || null,
    name: document.getElementById('tbl-name').value.trim(),
    capacity: parseInt(document.getElementById('tbl-cap').value || 4),
  };
  if (!data.name) { toast('Name required', 'error'); return; }
  await window.api.saveTable(data);
  closeModal();
  toast('Table saved', 'success');
  loadTablesSettings();
}

async function deleteTableItem(id) {
  if (!confirm('Delete this table?')) return;
  await window.api.deleteTable(id);
  toast('Table deleted', 'success');
  loadTablesSettings();
}
