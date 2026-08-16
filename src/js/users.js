async function loadUsers() {
  if (APP.user?.role === 'cashier') {
    document.getElementById('page-users').innerHTML = '<div style="text-align:center;padding:60px;color:var(--text-muted)">Access denied</div>';
    return;
  }
  
  const el = document.getElementById('page-users');
  el.innerHTML = `
    <div class="page-header">
      <div><div class="page-title">User Management</div><div class="page-subtitle">Manage staff accounts and roles</div></div>
      <button class="btn btn-primary" onclick="editUser(null)">+ Add User</button>
    </div>
    <div class="card">
      <div id="users-list">Loading...</div>
    </div>
  `;
  refreshUsers();
}

async function refreshUsers() {
  const users = await window.api.getUsers();
  const el = document.getElementById('users-list');
  if (!el) return;
  
  const roleColors = { admin: 'badge-red', manager: 'badge-blue', cashier: 'badge-green' };
  
  el.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead>
        <tbody>
          ${users.map(u => `
            <tr>
              <td><b>${u.name}</b></td>
              <td class="font-mono">${u.username}</td>
              <td><span class="badge ${roleColors[u.role] || 'badge-gray'}">${u.role}</span></td>
              <td>${u.active ? '<span class="badge badge-green">Active</span>' : '<span class="badge badge-red">Inactive</span>'}</td>
              <td style="color:var(--text-muted);font-size:12px">${formatDate(u.created_at)}</td>
              <td>
                <div style="display:flex;gap:4px">
                  <button class="btn btn-secondary btn-sm" onclick="editUser(${u.id})">Edit</button>
                  ${u.id !== APP.user?.id ? `<button class="btn btn-danger btn-sm" onclick="deleteUser(${u.id})">Del</button>` : ''}
                </div>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>
    
    <div class="card mt-16" style="margin-top:20px">
      <div class="card-title">Role Permissions</div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Feature</th><th>Admin</th><th>Manager</th><th>Cashier</th></tr></thead>
          <tbody>
            ${[
              ['POS Orders', '✅', '✅', '✅'],
              ['Menu Management', '✅', '✅', '❌'],
              ['Inventory', '✅', '✅', '❌'],
              ['Reports', '✅', '✅', '❌'],
              ['User Management', '✅', '❌', '❌'],
              ['Settings', '✅', '❌', '❌'],
              ['Expenses', '✅', '✅', '❌'],
            ].map(r => `<tr>${r.map((v, i) => `<td ${i === 0 ? '' : 'style="text-align:center"'}>${v}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function editUser(id) {
  const users = await window.api.getUsers();
  const user = id ? users.find(u => u.id === id) : null;
  
  openModal(user ? 'Edit User' : 'Add User', `
    <div class="form-row">
      <div class="form-group"><label>Full Name *</label><input class="form-control" id="usr-name" value="${user?.name || ''}"></div>
      <div class="form-group"><label>Username *</label><input class="form-control" id="usr-username" value="${user?.username || ''}"></div>
    </div>
    <div class="form-row mt-12">
      <div class="form-group"><label>Password ${user ? '(leave blank to keep)' : '*'}</label><input class="form-control" type="password" id="usr-pass" placeholder="${user ? 'Leave blank to keep' : 'Password'}"></div>
      <div class="form-group"><label>Role</label>
        <select class="form-control" id="usr-role">
          <option value="cashier" ${user?.role === 'cashier' ? 'selected' : ''}>Cashier</option>
          <option value="manager" ${user?.role === 'manager' ? 'selected' : ''}>Manager</option>
          <option value="admin" ${user?.role === 'admin' ? 'selected' : ''}>Admin</option>
        </select>
      </div>
    </div>
    <div class="form-group mt-12"><label>Status</label>
      <select class="form-control" id="usr-active">
        <option value="1" ${user?.active !== 0 ? 'selected' : ''}>Active</option>
        <option value="0" ${user?.active === 0 ? 'selected' : ''}>Inactive</option>
      </select>
    </div>
    <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:20px">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveUser(${id || 'null'})">Save</button>
    </div>
  `);
}

async function saveUser(id) {
  const pass = document.getElementById('usr-pass').value;
  const data = {
    id: id || null,
    name: document.getElementById('usr-name').value.trim(),
    username: document.getElementById('usr-username').value.trim(),
    role: document.getElementById('usr-role').value,
    active: parseInt(document.getElementById('usr-active').value),
  };
  if (pass) data.password = pass;
  if (!id && !pass) { toast('Password required for new users', 'error'); return; }
  if (!data.name || !data.username) { toast('Name and username required', 'error'); return; }
  
  await window.api.saveUser(data);
  closeModal();
  toast('User saved', 'success');
  refreshUsers();
}

async function deleteUser(id) {
  if (!confirm('Delete this user?')) return;
  await window.api.deleteUser(id);
  toast('User deleted', 'success');
  refreshUsers();
}
