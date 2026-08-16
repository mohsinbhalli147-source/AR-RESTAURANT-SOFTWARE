async function loadMenu() {
  const el = document.getElementById('page-menu');
  el.innerHTML = `
    <div class="page-header">
      <div>
        <div class="page-title">Menu Management</div>
        <div class="page-subtitle">Manage categories and menu items</div>
      </div>
    </div>
    
    <div class="grid-2" style="gap:16px;align-items:start">
      <!-- Categories -->
      <div class="card">
        <div class="flex-between mb-12">
          <div class="card-title" style="margin:0">Categories</div>
          <button class="btn btn-primary btn-sm" onclick="editCategory(null)">+ Add Category</button>
        </div>
        <div id="categories-list">Loading...</div>
      </div>
      
      <!-- Menu Items -->
      <div class="card">
        <div class="flex-between mb-12">
          <div class="card-title" style="margin:0">Menu Items</div>
          <button class="btn btn-primary btn-sm" onclick="editMenuItem(null)">+ Add Item</button>
        </div>
        <div style="margin-bottom:12px">
          <select class="form-control" id="menu-cat-filter" onchange="loadMenuItems()">
            <option value="">All Categories</option>
          </select>
        </div>
        <div id="menu-items-list">Loading...</div>
      </div>
    </div>
  `;
  
  await Promise.all([loadCategories(), loadMenuItems()]);
}

async function loadCategories() {
  const cats = await window.api.getCategories();
  const el = document.getElementById('categories-list');
  if (!el) return;
  
  // Also populate filter
  const filterSel = document.getElementById('menu-cat-filter');
  if (filterSel) {
    const current = filterSel.value;
    filterSel.innerHTML = '<option value="">All Categories</option>' +
      cats.map(c => `<option value="${c.id}" ${current == c.id ? 'selected' : ''}>${c.icon} ${c.name}</option>`).join('');
  }
  
  if (cats.length === 0) {
    el.innerHTML = '<div style="color:var(--text-muted);text-align:center;padding:20px">No categories yet</div>';
    return;
  }
  
  el.innerHTML = cats.map(c => `
    <div class="flex-between" style="padding:10px;background:var(--bg-tertiary);border-radius:8px;margin-bottom:6px;border:1px solid var(--border)">
      <div style="display:flex;align-items:center;gap:8px">
        <span style="font-size:20px">${c.icon}</span>
        <div>
          <div style="font-weight:600">${c.name}</div>
          <div style="font-size:11px;color:var(--text-muted)">${c.active ? '✅ Active' : '❌ Inactive'}</div>
        </div>
      </div>
      <div style="display:flex;gap:6px">
        <div class="color-dot" style="background:${c.color}"></div>
        <button class="btn btn-secondary btn-sm" onclick="editCategory(${c.id})">Edit</button>
        <button class="btn btn-danger btn-sm" onclick="deleteCategory(${c.id})">Del</button>
      </div>
    </div>`).join('');
}

async function loadMenuItems() {
  const catId = document.getElementById('menu-cat-filter')?.value;
  const items = await window.api.getMenuItems(catId || null);
  const el = document.getElementById('menu-items-list');
  if (!el) return;
  
  if (items.length === 0) {
    el.innerHTML = '<div style="color:var(--text-muted);text-align:center;padding:20px">No items found</div>';
    return;
  }
  
  el.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Item</th><th>Category</th><th>Price</th><th>Sizes</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          ${items.map(i => `
            <tr>
              <td><b>${i.name}</b>${i.description ? `<div style="font-size:11px;color:var(--text-muted)">${i.description}</div>` : ''}</td>
              <td style="font-size:12px">${i.category_name || '—'}</td>
              <td class="font-mono">${i.has_sizes ? 'Various' : currency(i.base_price)}</td>
              <td>${i.has_sizes ? `<span class="badge badge-blue">${i.sizes?.length || 0} sizes</span>` : '—'}</td>
              <td>${i.active ? '<span class="badge badge-green">Active</span>' : '<span class="badge badge-red">Inactive</span>'}</td>
              <td>
                <div style="display:flex;gap:4px">
                  <button class="btn btn-secondary btn-sm" onclick="editMenuItem(${i.id})">Edit</button>
                  <button class="btn btn-secondary btn-sm" onclick="editRecipe(${i.id}, '${i.name}')">Recipe</button>
                  <button class="btn btn-danger btn-sm" onclick="deleteMenuItem(${i.id})">Del</button>
                </div>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

async function editCategory(id) {
  const cats = await window.api.getCategories();
  const cat = id ? cats.find(c => c.id === id) : null;
  
  openModal(cat ? 'Edit Category' : 'Add Category', `
    <div class="form-group">
      <label>Name</label>
      <input class="form-control" id="cat-name" value="${cat?.name || ''}">
    </div>
    <div class="form-row mt-12">
      <div class="form-group">
        <label>Icon (Emoji)</label>
        <input class="form-control" id="cat-icon" value="${cat?.icon || '🍽️'}" placeholder="🍽️">
      </div>
      <div class="form-group">
        <label>Color</label>
        <input class="form-control" type="color" id="cat-color" value="${cat?.color || '#FF6B35'}">
      </div>
    </div>
    <div class="form-group mt-12">
      <label>Status</label>
      <select class="form-control" id="cat-active">
        <option value="1" ${cat?.active !== 0 ? 'selected' : ''}>Active</option>
        <option value="0" ${cat?.active === 0 ? 'selected' : ''}>Inactive</option>
      </select>
    </div>
    <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:20px">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveCategory(${id || 'null'})">Save</button>
    </div>
  `);
}

async function saveCategory(id) {
  const data = {
    id: id || null,
    name: document.getElementById('cat-name').value.trim(),
    icon: document.getElementById('cat-icon').value.trim(),
    color: document.getElementById('cat-color').value,
    active: parseInt(document.getElementById('cat-active').value),
  };
  if (!data.name) { toast('Name required', 'error'); return; }
  
  await window.api.saveCategory(data);
  closeModal();
  toast('Category saved', 'success');
  await Promise.all([loadCategories(), loadMenuItems()]);
}

async function deleteCategory(id) {
  if (!confirm('Delete this category?')) return;
  await window.api.deleteCategory(id);
  toast('Category deleted', 'success');
  loadCategories();
}

async function editMenuItem(id) {
  const cats = await window.api.getCategories();
  let item = null;
  
  if (id) {
    const items = await window.api.getMenuItems();
    item = items.find(i => i.id === id);
  }
  
  const catOptions = cats.map(c => `<option value="${c.id}" ${item?.category_id === c.id ? 'selected' : ''}>${c.icon} ${c.name}</option>`).join('');
  const sizesHtml = (item?.sizes || []).map((s, i) => `
    <div class="flex-row size-row" data-idx="${i}">
      <input class="form-control" placeholder="Name" value="${s.name}" oninput="this.closest('.size-row').dataset.name=this.value" style="flex:1">
      <input class="form-control" placeholder="Price" type="number" value="${s.price}" oninput="this.closest('.size-row').dataset.price=this.value" style="width:100px">
      <button class="btn btn-danger btn-sm btn-icon" onclick="this.closest('.size-row').remove()">✕</button>
    </div>`).join('');
  
  const extrasHtml = (item?.extras || []).map((ex, i) => `
    <div class="flex-row extra-row" data-idx="${i}">
      <input class="form-control" placeholder="Extra name" value="${ex.name}" oninput="this.closest('.extra-row').dataset.name=this.value" style="flex:1">
      <input class="form-control" placeholder="Price" type="number" value="${ex.price}" oninput="this.closest('.extra-row').dataset.price=this.value" style="width:100px">
      <button class="btn btn-danger btn-sm btn-icon" onclick="this.closest('.extra-row').remove()">✕</button>
    </div>`).join('');
  
  openModal(item ? 'Edit Menu Item' : 'Add Menu Item', `
    <div class="form-row">
      <div class="form-group">
        <label>Name *</label>
        <input class="form-control" id="mi-name" value="${item?.name || ''}">
      </div>
      <div class="form-group">
        <label>Category</label>
        <select class="form-control" id="mi-category">${catOptions}</select>
      </div>
    </div>
    <div class="form-group mt-12">
      <label>Description</label>
      <input class="form-control" id="mi-desc" value="${item?.description || ''}" placeholder="Optional description">
    </div>
    <div class="form-row mt-12">
      <div class="form-group">
        <label>Has Multiple Sizes?</label>
        <select class="form-control" id="mi-has-sizes" onchange="toggleSizesSection()">
          <option value="0" ${!item?.has_sizes ? 'selected' : ''}>No — Single Price</option>
          <option value="1" ${item?.has_sizes ? 'selected' : ''}>Yes — Multiple Sizes</option>
        </select>
      </div>
      <div class="form-group" id="base-price-section" ${item?.has_sizes ? 'style="display:none"' : ''}>
        <label>Base Price</label>
        <input class="form-control" type="number" id="mi-price" value="${item?.base_price || 0}" min="0">
      </div>
      <div class="form-group">
        <label>Status</label>
        <select class="form-control" id="mi-active">
          <option value="1" ${item?.active !== 0 ? 'selected' : ''}>Active</option>
          <option value="0" ${item?.active === 0 ? 'selected' : ''}>Inactive</option>
        </select>
      </div>
    </div>
    
    <div id="sizes-section" ${!item?.has_sizes ? 'style="display:none"' : ''}>
      <div class="flex-between mt-16 mb-12">
        <label>Sizes & Prices</label>
        <button class="btn btn-secondary btn-sm" onclick="addSizeRow()">+ Add Size</button>
      </div>
      <div id="sizes-list">${sizesHtml}</div>
    </div>
    
    <div>
      <div class="flex-between mt-16 mb-12">
        <label>Extra Options</label>
        <button class="btn btn-secondary btn-sm" onclick="addExtraRow()">+ Add Extra</button>
      </div>
      <div id="extras-list-mi">${extrasHtml}</div>
    </div>
    
    <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:20px">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveMenuItem(${id || 'null'})">Save</button>
    </div>
  `, 'modal-lg');
}

window.toggleSizesSection = function() {
  const hasSizes = document.getElementById('mi-has-sizes')?.value === '1';
  document.getElementById('sizes-section').style.display = hasSizes ? '' : 'none';
  document.getElementById('base-price-section').style.display = hasSizes ? 'none' : '';
};

window.addSizeRow = function() {
  const div = document.createElement('div');
  div.className = 'flex-row size-row';
  div.style.marginBottom = '6px';
  div.innerHTML = `
    <input class="form-control" placeholder="Size (e.g. Small)" style="flex:1">
    <input class="form-control" placeholder="Price" type="number" style="width:100px">
    <button class="btn btn-danger btn-sm btn-icon" onclick="this.closest('.size-row').remove()">✕</button>`;
  document.getElementById('sizes-list').appendChild(div);
};

window.addExtraRow = function() {
  const div = document.createElement('div');
  div.className = 'flex-row extra-row';
  div.style.marginBottom = '6px';
  div.innerHTML = `
    <input class="form-control" placeholder="Extra name (e.g. Extra Cheese)" style="flex:1">
    <input class="form-control" placeholder="Price" type="number" style="width:100px">
    <button class="btn btn-danger btn-sm btn-icon" onclick="this.closest('.extra-row').remove()">✕</button>`;
  document.getElementById('extras-list-mi').appendChild(div);
};

async function saveMenuItem(id) {
  const hasSizes = document.getElementById('mi-has-sizes').value === '1';
  const sizes = [];
  const extras = [];
  
  document.querySelectorAll('.size-row').forEach(row => {
    const inputs = row.querySelectorAll('input');
    if (inputs[0].value && inputs[1].value) {
      sizes.push({ name: inputs[0].value, price: parseFloat(inputs[1].value) });
    }
  });
  
  document.querySelectorAll('.extra-row').forEach(row => {
    const inputs = row.querySelectorAll('input');
    if (inputs[0].value) {
      extras.push({ name: inputs[0].value, price: parseFloat(inputs[1].value || 0) });
    }
  });
  
  const data = {
    id: id || null,
    category_id: parseInt(document.getElementById('mi-category').value),
    name: document.getElementById('mi-name').value.trim(),
    description: document.getElementById('mi-desc').value.trim(),
    base_price: parseFloat(document.getElementById('mi-price')?.value || 0),
    has_sizes: hasSizes ? 1 : 0,
    active: parseInt(document.getElementById('mi-active').value),
    sizes,
    extras,
  };
  
  if (!data.name) { toast('Name required', 'error'); return; }
  
  await window.api.saveMenuItem(data);
  closeModal();
  toast('Menu item saved', 'success');
  loadMenuItems();
}

async function deleteMenuItem(id) {
  if (!confirm('Delete this menu item?')) return;
  await window.api.deleteMenuItem(id);
  toast('Item deleted', 'success');
  loadMenuItems();
}

async function editRecipe(itemId, itemName) {
  const [inventory, recipes] = await Promise.all([
    window.api.getInventory(),
    window.api.getRecipes(itemId)
  ]);
  
  const invOptions = inventory.map(i => `<option value="${i.id}">${i.name} (${i.unit})</option>`).join('');
  
  const recipeRows = recipes.map((r, i) => `
    <div class="flex-row recipe-row" style="margin-bottom:6px">
      <select class="form-control" style="flex:1">${inventory.map(inv => `<option value="${inv.id}" ${inv.id === r.inventory_id ? 'selected' : ''}>${inv.name} (${inv.unit})</option>`).join('')}</select>
      <input class="form-control" type="number" placeholder="Qty" value="${r.quantity}" style="width:80px">
      <button class="btn btn-danger btn-sm btn-icon" onclick="this.closest('.recipe-row').remove()">✕</button>
    </div>`).join('');
  
  openModal(`Recipe — ${itemName}`, `
    <p style="color:var(--text-muted);font-size:13px;margin-bottom:16px">Define which raw materials are used when this item is ordered. Inventory will reduce automatically.</p>
    <div id="recipe-rows">${recipeRows}</div>
    <button class="btn btn-secondary btn-sm mt-12" onclick="addRecipeRow('${invOptions}')">+ Add Ingredient</button>
    <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:20px">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveRecipe(${itemId})">Save Recipe</button>
    </div>
  `);
}

window.addRecipeRow = function(invOptions) {
  const div = document.createElement('div');
  div.className = 'flex-row recipe-row';
  div.style.marginBottom = '6px';
  div.innerHTML = `
    <select class="form-control" style="flex:1">${invOptions}</select>
    <input class="form-control" type="number" placeholder="Qty" value="1" style="width:80px">
    <button class="btn btn-danger btn-sm btn-icon" onclick="this.closest('.recipe-row').remove()">✕</button>`;
  document.getElementById('recipe-rows').appendChild(div);
};

async function saveRecipe(itemId) {
  const ingredients = [];
  document.querySelectorAll('.recipe-row').forEach(row => {
    const sel = row.querySelector('select');
    const inp = row.querySelector('input');
    if (sel && inp) {
      ingredients.push({ inventory_id: parseInt(sel.value), quantity: parseFloat(inp.value || 1) });
    }
  });
  await window.api.saveRecipe({ item_id: itemId, ingredients });
  closeModal();
  toast('Recipe saved', 'success');
}
