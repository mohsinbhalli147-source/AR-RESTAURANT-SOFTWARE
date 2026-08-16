const { contextBridge, ipcRenderer } = require('electron');

// Helper to unwrap response for backward compatibility
async function unwrapResponse(promise) {
  const result = await promise;
  if (result && typeof result === 'object' && 'success' in result) {
    if (result.success) {
      return result.data !== undefined ? result.data : result;
    } else {
      throw new Error(result.error || 'Operation failed');
    }
  }
  return result;
}

contextBridge.exposeInMainWorld('api', {
  // Window
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close: () => ipcRenderer.send('window-close'),

  // Auth
  login: (data) => unwrapResponse(ipcRenderer.invoke('login', data)),

  // Settings
  getSettings: () => unwrapResponse(ipcRenderer.invoke('get-settings')),
  saveSettings: (data) => unwrapResponse(ipcRenderer.invoke('save-settings', data)),

  // Categories
  getCategories: () => unwrapResponse(ipcRenderer.invoke('get-categories')),
  saveCategory: (data) => unwrapResponse(ipcRenderer.invoke('save-category', data)),
  deleteCategory: (id) => unwrapResponse(ipcRenderer.invoke('delete-category', id)),

  // Menu Items
  getMenuItems: (categoryId) => unwrapResponse(ipcRenderer.invoke('get-menu-items', categoryId)),
  saveMenuItem: (data) => unwrapResponse(ipcRenderer.invoke('save-menu-item', data)),
  deleteMenuItem: (id) => unwrapResponse(ipcRenderer.invoke('delete-menu-item', id)),

  // Tables
  getTables: () => unwrapResponse(ipcRenderer.invoke('get-tables')),
  saveTable: (data) => unwrapResponse(ipcRenderer.invoke('save-table', data)),
  deleteTable: (id) => unwrapResponse(ipcRenderer.invoke('delete-table', id)),

  // Orders
  getOrders: (filters) => unwrapResponse(ipcRenderer.invoke('get-orders', filters)),
  getOrder: (id) => unwrapResponse(ipcRenderer.invoke('get-order', id)),
  createOrder: (data) => unwrapResponse(ipcRenderer.invoke('create-order', data)),
  addOrderItems: (data) => unwrapResponse(ipcRenderer.invoke('add-order-items', data)),
  removeOrderItem: (id) => unwrapResponse(ipcRenderer.invoke('remove-order-item', id)),
  updateOrderItemQty: (data) => unwrapResponse(ipcRenderer.invoke('update-order-item-qty', data)),
  completePayment: (data) => unwrapResponse(ipcRenderer.invoke('complete-payment', data)),
  cancelOrder: (id) => unwrapResponse(ipcRenderer.invoke('cancel-order', id)),
  markItemsPrinted: (id) => unwrapResponse(ipcRenderer.invoke('mark-items-printed', id)),

  // Customers
  getCustomers: (search) => unwrapResponse(ipcRenderer.invoke('get-customers', search)),
  getCustomerByPhone: (phone) => unwrapResponse(ipcRenderer.invoke('get-customer-by-phone', phone)),
  saveCustomer: (data) => unwrapResponse(ipcRenderer.invoke('save-customer', data)),

  // Inventory
  getInventory: () => unwrapResponse(ipcRenderer.invoke('get-inventory')),
  saveInventory: (data) => unwrapResponse(ipcRenderer.invoke('save-inventory', data)),
  deleteInventory: (id) => unwrapResponse(ipcRenderer.invoke('delete-inventory', id)),
  addStock: (data) => unwrapResponse(ipcRenderer.invoke('add-stock', data)),

  // Recipes
  getRecipes: (itemId) => unwrapResponse(ipcRenderer.invoke('get-recipes', itemId)),
  saveRecipe: (data) => unwrapResponse(ipcRenderer.invoke('save-recipe', data)),

  // Expenses
  getExpenses: (filters) => unwrapResponse(ipcRenderer.invoke('get-expenses', filters)),
  saveExpense: (data) => unwrapResponse(ipcRenderer.invoke('save-expense', data)),
  deleteExpense: (id) => unwrapResponse(ipcRenderer.invoke('delete-expense', id)),

  // Delivery
  getDeliveries: () => unwrapResponse(ipcRenderer.invoke('get-deliveries')),
  updateDeliveryStatus: (data) => unwrapResponse(ipcRenderer.invoke('update-delivery-status', data)),

  // Users
  getUsers: () => unwrapResponse(ipcRenderer.invoke('get-users')),
  saveUser: (data) => unwrapResponse(ipcRenderer.invoke('save-user', data)),
  deleteUser: (id) => unwrapResponse(ipcRenderer.invoke('delete-user', id)),

  // Reports
  getReport: (data) => unwrapResponse(ipcRenderer.invoke('get-report', data)),

  // Backup
  backupDb: () => unwrapResponse(ipcRenderer.invoke('backup-db')),
  restoreDb: () => unwrapResponse(ipcRenderer.invoke('restore-db')),

  // WhatsApp
  openWhatsapp: (data) => unwrapResponse(ipcRenderer.invoke('open-whatsapp', data)),

  // Print
  print: (content) => unwrapResponse(ipcRenderer.invoke('print', content)),

  // Daily Counter
  getCounterStatus: () => unwrapResponse(ipcRenderer.invoke('get-counter-status')),
  openCounter: (data) => unwrapResponse(ipcRenderer.invoke('open-counter', data)),
  closeCounter: (data) => unwrapResponse(ipcRenderer.invoke('close-counter', data)),
  getCounterHistory: () => unwrapResponse(ipcRenderer.invoke('get-counter-history')),

  // Sync status events (online/offline)
  onSyncStatus: (callback) => ipcRenderer.on('sync-status', (event, data) => callback(data)),
});
