/**
 * Settings IPC Handlers
 */
const { getDB, logAudit } = require('../database/connection');

/**
 * Get all settings
 */
function handleGetSettings() {
  try {
    const db = getDB();
    const rows = db.prepare('SELECT key, value FROM settings').all();
    const settings = Object.fromEntries(rows.map(r => [r.key, r.value]));
    return { success: true, settings };

  } catch (err) {
    console.error('Get settings error:', err);
    return { success: false, error: 'Failed to fetch settings' };
  }
}

/**
 * Save settings
 */
function handleSaveSettings(event, data) {
  try {
    if (!data || typeof data !== 'object') {
      return { success: false, error: 'Invalid settings data' };
    }

    const db = getDB();
    const upsert = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
    
    const tx = db.transaction((d) => { 
      for (const [k, v] of Object.entries(d)) upsert.run(k, v); 
    });
    tx(data);
    
    logAudit(null, 'update_settings', 'settings', null, null, data);

    return { success: true };

  } catch (err) {
    console.error('Save settings error:', err);
    return { success: false, error: 'Failed to save settings' };
  }
}

module.exports = {
  handleGetSettings,
  handleSaveSettings
};
