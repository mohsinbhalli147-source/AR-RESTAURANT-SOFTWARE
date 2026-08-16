/**
 * Table IPC Handlers
 */
const { getDB, logAudit } = require('../database/connection');

/**
 * Get all tables
 */
function handleGetTables() {
  try {
    const db = getDB();
    const tables = db.prepare(`
      SELECT t.*, o.id as order_id, o.order_number 
      FROM tables t 
      LEFT JOIN orders o ON t.id = o.table_id AND o.status = 'open'
      WHERE t.active = 1
    `).all();
    
    return { success: true, data: tables };

  } catch (err) {
    console.error('Get tables error:', err);
    return { success: false, error: 'Failed to fetch tables' };
  }
}

/**
 * Save table
 */
function handleSaveTable(event, data) {
  try {
    if (!data || !data.name) {
      return { success: false, error: 'Table name is required' };
    }

    const db = getDB();

    if (data.id) {
      const existing = db.prepare('SELECT * FROM tables WHERE id = ?').get(data.id);
      if (!existing) {
        return { success: false, error: 'Table not found' };
      }

      db.prepare('UPDATE tables SET name=?, capacity=? WHERE id=?')
        .run(data.name, data.capacity, data.id);
      
      logAudit(null, 'update_table', 'tables', data.id, existing, data);
    } else {
      const result = db.prepare('INSERT INTO tables (name, capacity) VALUES (?, ?)')
        .run(data.name, data.capacity);
      
      logAudit(null, 'create_table', 'tables', result.lastInsertRowid, null, data);
    }

    return { success: true };

  } catch (err) {
    console.error('Save table error:', err);
    return { success: false, error: 'Failed to save table' };
  }
}

/**
 * Delete table (soft delete)
 */
function handleDeleteTable(event, id) {
  try {
    if (!id) {
      return { success: false, error: 'Table ID is required' };
    }

    const db = getDB();
    const existing = db.prepare('SELECT * FROM tables WHERE id = ?').get(id);
    if (!existing) {
      return { success: false, error: 'Table not found' };
    }

    db.prepare('UPDATE tables SET active=0 WHERE id=?').run(id);
    logAudit(null, 'delete_table', 'tables', id, existing, null);

    return { success: true };

  } catch (err) {
    console.error('Delete table error:', err);
    return { success: false, error: 'Failed to delete table' };
  }
}

module.exports = {
  handleGetTables,
  handleSaveTable,
  handleDeleteTable
};
