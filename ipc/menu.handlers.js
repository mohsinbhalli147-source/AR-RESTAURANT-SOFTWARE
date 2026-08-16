/**
 * Menu IPC Handlers
 */
const { getDB, logAudit } = require('../database/connection');
const { validateMenuItem } = require('../utils/validators');

/**
 * Get categories
 */
function handleGetCategories() {
  try {
    const db = getDB();
    const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order').all();
    return { success: true, data: categories };

  } catch (err) {
    console.error('Get categories error:', err);
    return { success: false, error: 'Failed to fetch categories' };
  }
}

/**
 * Save category
 */
function handleSaveCategory(event, data) {
  try {
    if (!data || !data.name) {
      return { success: false, error: 'Category name is required' };
    }

    const db = getDB();

    if (data.id) {
      const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(data.id);
      if (!existing) {
        return { success: false, error: 'Category not found' };
      }

      db.prepare('UPDATE categories SET name=?, icon=?, color=?, active=? WHERE id=?')
        .run(data.name, data.icon, data.color, data.active, data.id);
      
      logAudit(null, 'update_category', 'categories', data.id, existing, data);
    } else {
      const result = db.prepare('INSERT INTO categories (name, icon, color, sort_order) VALUES (?, ?, ?, ?)')
        .run(data.name, data.icon, data.color, data.sort_order || 0);
      
      logAudit(null, 'create_category', 'categories', result.lastInsertRowid, null, data);
    }

    return { success: true };

  } catch (err) {
    console.error('Save category error:', err);
    return { success: false, error: 'Failed to save category' };
  }
}

/**
 * Delete category
 */
function handleDeleteCategory(event, id) {
  try {
    if (!id) {
      return { success: false, error: 'Category ID is required' };
    }

    const db = getDB();
    const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
    if (!existing) {
      return { success: false, error: 'Category not found' };
    }

    db.prepare('DELETE FROM categories WHERE id=?').run(id);
    logAudit(null, 'delete_category', 'categories', id, existing, null);

    return { success: true };

  } catch (err) {
    console.error('Delete category error:', err);
    return { success: false, error: 'Failed to delete category' };
  }
}

/**
 * Get menu items
 */
function handleGetMenuItems(event, categoryId) {
  try {
    const db = getDB();
    let items;
    
    if (categoryId) {
      items = db.prepare('SELECT m.*, c.name as category_name FROM menu_items m LEFT JOIN categories c ON m.category_id = c.id WHERE m.category_id = ? ORDER BY m.name').all(categoryId);
    } else {
      items = db.prepare('SELECT m.*, c.name as category_name FROM menu_items m LEFT JOIN categories c ON m.category_id = c.id ORDER BY c.sort_order, m.name').all();
    }
    
    const getSizes = db.prepare('SELECT * FROM item_sizes WHERE item_id = ?');
    const getExtras = db.prepare('SELECT * FROM item_extras WHERE item_id = ?');
    
    return { 
      success: true, 
      data: items.map(item => ({
        ...item,
        sizes: getSizes.all(item.id),
        extras: getExtras.all(item.id)
      }))
    };

  } catch (err) {
    console.error('Get menu items error:', err);
    return { success: false, error: 'Failed to fetch menu items' };
  }
}

/**
 * Save menu item
 */
function handleSaveMenuItem(event, data) {
  try {
    const validation = validateMenuItem(data);
    if (!validation.valid) {
      return { success: false, error: validation.error };
    }

    const db = getDB();
    let itemId = data.id;

    if (itemId) {
      const existing = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(itemId);
      if (!existing) {
        return { success: false, error: 'Menu item not found' };
      }

      db.prepare('UPDATE menu_items SET category_id=?, name=?, description=?, base_price=?, has_sizes=?, active=? WHERE id=?')
        .run(data.category_id, data.name, data.description, data.base_price, data.has_sizes, data.active, itemId);
      
      db.prepare('DELETE FROM item_sizes WHERE item_id=?').run(itemId);
      db.prepare('DELETE FROM item_extras WHERE item_id=?').run(itemId);
      
      logAudit(null, 'update_menu_item', 'menu_items', itemId, existing, data);
    } else {
      const result = db.prepare('INSERT INTO menu_items (category_id, name, description, base_price, has_sizes, active) VALUES (?, ?, ?, ?, ?, ?)')
        .run(data.category_id, data.name, data.description, data.base_price, data.has_sizes, data.active ?? 1);
      itemId = result.lastInsertRowid;
      
      logAudit(null, 'create_menu_item', 'menu_items', itemId, null, data);
    }

    if (data.sizes && data.sizes.length > 0) {
      const ins = db.prepare('INSERT INTO item_sizes (item_id, name, price) VALUES (?, ?, ?)');
      data.sizes.forEach(s => ins.run(itemId, s.name, s.price));
    }

    if (data.extras && data.extras.length > 0) {
      const ins = db.prepare('INSERT INTO item_extras (item_id, name, price) VALUES (?, ?, ?)');
      data.extras.forEach(ex => ins.run(itemId, ex.name, ex.price));
    }

    return { success: true, id: itemId };

  } catch (err) {
    console.error('Save menu item error:', err);
    return { success: false, error: 'Failed to save menu item' };
  }
}

/**
 * Delete menu item
 */
function handleDeleteMenuItem(event, id) {
  try {
    if (!id) {
      return { success: false, error: 'Menu item ID is required' };
    }

    const db = getDB();
    const existing = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id);
    if (!existing) {
      return { success: false, error: 'Menu item not found' };
    }

    db.prepare('DELETE FROM menu_items WHERE id=?').run(id);
    logAudit(null, 'delete_menu_item', 'menu_items', id, existing, null);

    return { success: true };

  } catch (err) {
    console.error('Delete menu item error:', err);
    return { success: false, error: 'Failed to delete menu item' };
  }
}

module.exports = {
  handleGetCategories,
  handleSaveCategory,
  handleDeleteCategory,
  handleGetMenuItems,
  handleSaveMenuItem,
  handleDeleteMenuItem
};
