async function loadCustomers() {
  const el = document.getElementById('page-customers');
  el.innerHTML = `
    <div class="page-header">
      <div><div class="page-title">Customers</div><div class="page-subtitle">Customer database and history</div></div>
      <button class="btn btn-primary" onclick="editCustomer(null)">+ Add Customer</button>
    </div>
    <div class="card">
      <div style="margin-bottom:12px">
        <div class="search-bar" style="max-width:300px">
          <span class="search-icon">🔍</span>
          <input type="text" placeholder="Search by name or phone..." oninput="searchCustomers(this.value)" id="cust-search">
        </div>
      </div>
      <div id="customers-list">Loading...</div>
    </div>
  `;
  await refreshCustomers();
}

async function refreshCustomers(search) {
  const customers = await window.api.getCustomers(search);
  const el = document.getElementById('customers-list');
  if (!el) return;
  
  if (customers.length === 0) {
    el.innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-muted)">No customers found</div>';
    return;
  }
  
  el.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Name</th><th>Phone</th><th>Address</th><th>Total Orders</th><th>Total Spent</th><th>Since</th><th>Actions</th></tr></thead>
        <tbody>
          ${customers.map(c => `
            <tr>
              <td><b>${c.name}</b></td>
              <td class="font-mono">${c.phone || '—'}</td>
              <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${c.address || '—'}</td>
              <td><span class="badge badge-blue">${c.total_orders}</span></td>
              <td class="font-mono text-accent">${currency(c.total_spent)}</td>
              <td style="color:var(--text-muted);font-size:12px">${formatDate(c.created_at)}</td>
              <td>
                <div style="display:flex;gap:4px">
                  <button class="btn btn-secondary btn-sm" onclick="editCustomer(${c.id})">Edit</button>
                  ${c.phone ? `<button class="btn btn-success btn-sm" onclick="whatsappCustomer('${c.phone}')">📱</button>` : ''}
                </div>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

let searchTimeout;
function searchCustomers(val) {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => refreshCustomers(val), 300);
}

async function editCustomer(id) {
  const customers = await window.api.getCustomers();
  const customer = id ? customers.find(c => c.id === id) : null;
  
  openModal(customer ? 'Edit Customer' : 'Add Customer', `
    <div class="form-group"><label>Name *</label><input class="form-control" id="cust-name" value="${customer?.name || ''}"></div>
    <div class="form-group mt-12"><label>Phone</label><input class="form-control" id="cust-phone" value="${customer?.phone || ''}" placeholder="+92 300 0000000"></div>
    <div class="form-group mt-12"><label>Address</label><textarea class="form-control" id="cust-address" rows="2" placeholder="Full delivery address">${customer?.address || ''}</textarea></div>
    <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:20px">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveCustomer(${id || 'null'})">Save</button>
    </div>
  `);
}

async function saveCustomer(id) {
  const data = {
    id: id || null,
    name: document.getElementById('cust-name').value.trim(),
    phone: document.getElementById('cust-phone').value.trim(),
    address: document.getElementById('cust-address').value.trim(),
  };
  if (!data.name) { toast('Name required', 'error'); return; }
  
  await window.api.saveCustomer(data);
  closeModal();
  toast('Customer saved', 'success');
  refreshCustomers();
}

function whatsappCustomer(phone) {
  const msg = `Hello! This is ${APP.settings.restaurant_name || 'MAXRO Pizza'}. How can we help you?`;
  window.api.openWhatsapp({ phone, message: msg });
}
