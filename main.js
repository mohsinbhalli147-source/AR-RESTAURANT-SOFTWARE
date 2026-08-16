const path = require('path');
const electron = require('electron');
const app = electron.app;
const BrowserWindow = electron.BrowserWindow;
const ipcMain = electron.ipcMain;

let mainWindow;

// Import handlers
const { initDatabase } = require('./database/connection');
const { 
  handleLogin, 
  handleSaveUser, 
  handleDeleteUser, 
  handleGetUsers 
} = require('./ipc/auth.handlers');
const {
  handleGetOrders,
  handleGetOrder,
  handleCreateOrder,
  handleAddOrderItems,
  handleRemoveOrderItem,
  handleUpdateOrderItemQty,
  handleCompletePayment,
  handleCancelOrder,
  handleMarkItemsPrinted
} = require('./ipc/order.handlers');
const {
  handleGetCategories,
  handleSaveCategory,
  handleDeleteCategory,
  handleGetMenuItems,
  handleSaveMenuItem,
  handleDeleteMenuItem
} = require('./ipc/menu.handlers');
const {
  handleGetInventory,
  handleSaveInventory,
  handleDeleteInventory,
  handleAddStock,
  handleGetRecipes,
  handleSaveRecipe
} = require('./ipc/inventory.handlers');
const {
  handleGetCustomers,
  handleGetCustomerByPhone,
  handleSaveCustomer
} = require('./ipc/customer.handlers');
const {
  handleGetTables,
  handleSaveTable,
  handleDeleteTable
} = require('./ipc/table.handlers');
const {
  handleGetExpenses,
  handleSaveExpense,
  handleDeleteExpense
} = require('./ipc/expense.handlers');
const {
  handleGetDeliveries,
  handleUpdateDeliveryStatus
} = require('./ipc/delivery.handlers');
const {
  handleGetReport
} = require('./ipc/report.handlers');
const {
  handleGetSettings,
  handleSaveSettings
} = require('./ipc/settings.handlers');
const {
  handleBackupDb,
  handleRestoreDb
} = require('./ipc/backup.handlers');
const {
  handleOpenWhatsapp,
  handlePrint
} = require('./ipc/utility.handlers');
const firebase = require('./database/firebase');
const {
  handleGetCounterStatus,
  handleOpenCounter,
  handleCloseCounter,
  handleGetCounterHistory
} = require('./ipc/counter.handlers');

/**
 * Create main application window
 */
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    titleBarStyle: 'hidden',
    frame: false,
    backgroundColor: '#0f0f0f',
    show: false,
    icon: path.join(__dirname, 'assets/icon.png')
  });

  mainWindow.loadFile('src/index.html');
  mainWindow.once('ready-to-show', () => mainWindow.show());
}

/**
 * Initialize application
 */
app.whenReady().then(() => {
  const dbInitialized = initDatabase(app);
  if (!dbInitialized) {
    console.error('Failed to initialize database');
    app.quit();
    return;
  }
  
  // Initialize Firebase online sync (offline-first; fails gracefully if no config)
  const fbEnabled = firebase.initFirebase();
  if (fbEnabled) {
    firebase.attachListeners();
    firebase.onStatus((online) => {
      console.log('Firebase online:', online);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('sync-status', { online });
      }
    });
    console.log('Firebase sync enabled');
  } else {
    console.log('Firebase sync disabled (no config)');
  }

  createWindow();
  registerIPCHandlers();
});

/**
 * Handle window close
 */
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

/**
 * Register all IPC handlers
 */
function registerIPCHandlers() {
  try {
    // ========== WINDOW CONTROLS ==========
    ipcMain.on('window-minimize', () => {
      try {
        mainWindow.minimize();
      } catch (err) {
        console.error('Minimize error:', err);
      }
    });

    ipcMain.on('window-maximize', () => {
      try {
        if (mainWindow.isMaximized()) {
          mainWindow.unmaximize();
        } else {
          mainWindow.maximize();
        }
      } catch (err) {
        console.error('Maximize error:', err);
      }
    });

    ipcMain.on('window-close', () => {
      try {
        mainWindow.close();
      } catch (err) {
        console.error('Close error:', err);
      }
    });

    // ========== AUTHENTICATION ==========
    ipcMain.handle('login', async (event, data) => {
      return await handleLogin(event, data);
    });

    ipcMain.handle('get-users', () => {
      return handleGetUsers();
    });

    ipcMain.handle('save-user', async (event, data) => {
      return await handleSaveUser(event, data);
    });

    ipcMain.handle('delete-user', (event, id) => {
      return handleDeleteUser(event, id);
    });

    // ========== ORDERS ==========
    ipcMain.handle('get-orders', (event, filters) => {
      return handleGetOrders(event, filters);
    });

    ipcMain.handle('get-order', (event, id) => {
      return handleGetOrder(event, id);
    });

    ipcMain.handle('create-order', async (event, data) => {
      return await handleCreateOrder(event, data);
    });

    ipcMain.handle('add-order-items', async (event, data) => {
      return await handleAddOrderItems(event, data);
    });

    ipcMain.handle('remove-order-item', (event, itemId) => {
      return handleRemoveOrderItem(event, itemId);
    });

    ipcMain.handle('update-order-item-qty', (event, data) => {
      return handleUpdateOrderItemQty(event, data);
    });

    ipcMain.handle('complete-payment', async (event, data) => {
      return await handleCompletePayment(event, data);
    });

    ipcMain.handle('cancel-order', (event, order_id) => {
      return handleCancelOrder(event, order_id);
    });

    ipcMain.handle('mark-items-printed', (event, order_id) => {
      return handleMarkItemsPrinted(event, order_id);
    });

    // ========== MENU ==========
    ipcMain.handle('get-categories', () => {
      return handleGetCategories();
    });

    ipcMain.handle('save-category', (event, data) => {
      return handleSaveCategory(event, data);
    });

    ipcMain.handle('delete-category', (event, id) => {
      return handleDeleteCategory(event, id);
    });

    ipcMain.handle('get-menu-items', (event, categoryId) => {
      return handleGetMenuItems(event, categoryId);
    });

    ipcMain.handle('save-menu-item', (event, data) => {
      return handleSaveMenuItem(event, data);
    });

    ipcMain.handle('delete-menu-item', (event, id) => {
      return handleDeleteMenuItem(event, id);
    });

    // ========== INVENTORY ==========
    ipcMain.handle('get-inventory', () => {
      return handleGetInventory();
    });

    ipcMain.handle('save-inventory', (event, data) => {
      return handleSaveInventory(event, data);
    });

    ipcMain.handle('delete-inventory', (event, id) => {
      return handleDeleteInventory(event, id);
    });

    ipcMain.handle('add-stock', (event, data) => {
      return handleAddStock(event, data);
    });

    ipcMain.handle('get-recipes', (event, itemId) => {
      return handleGetRecipes(event, itemId);
    });

    ipcMain.handle('save-recipe', (event, data) => {
      return handleSaveRecipe(event, data);
    });

    // ========== CUSTOMERS ==========
    ipcMain.handle('get-customers', (event, search) => {
      return handleGetCustomers(event, search);
    });

    ipcMain.handle('get-customer-by-phone', (event, phone) => {
      return handleGetCustomerByPhone(event, phone);
    });

    ipcMain.handle('save-customer', (event, data) => {
      return handleSaveCustomer(event, data);
    });

    // ========== TABLES ==========
    ipcMain.handle('get-tables', () => {
      return handleGetTables();
    });

    ipcMain.handle('save-table', (event, data) => {
      return handleSaveTable(event, data);
    });

    ipcMain.handle('delete-table', (event, id) => {
      return handleDeleteTable(event, id);
    });

    // ========== EXPENSES ==========
    ipcMain.handle('get-expenses', (event, filters) => {
      return handleGetExpenses(event, filters);
    });

    ipcMain.handle('save-expense', (event, data) => {
      return handleSaveExpense(event, data);
    });

    ipcMain.handle('delete-expense', (event, id) => {
      return handleDeleteExpense(event, id);
    });

    // ========== DELIVERY ==========
    ipcMain.handle('get-deliveries', () => {
      return handleGetDeliveries();
    });

    ipcMain.handle('update-delivery-status', (event, data) => {
      return handleUpdateDeliveryStatus(event, data);
    });

    // ========== REPORTS ==========
    ipcMain.handle('get-report', (event, data) => {
      return handleGetReport(event, data);
    });

    // ========== SETTINGS ==========
    ipcMain.handle('get-settings', () => {
      return handleGetSettings();
    });

    ipcMain.handle('save-settings', (event, data) => {
      return handleSaveSettings(event, data);
    });

    // ========== BACKUP ==========
    ipcMain.handle('backup-db', async () => {
      return await handleBackupDb(null, mainWindow);
    });

    ipcMain.handle('restore-db', async () => {
      return await handleRestoreDb(null, mainWindow, app);
    });

    // ========== UTILITIES ==========
    ipcMain.handle('open-whatsapp', (event, data) => {
      return handleOpenWhatsapp(event, data);
    });

    ipcMain.handle('print', (event, content) => {
      return handlePrint(event, content);
    });

    // ========== DAILY COUNTER ==========
    ipcMain.handle('get-counter-status', () => {
      return handleGetCounterStatus();
    });

    ipcMain.handle('open-counter', (event, data) => {
      return handleOpenCounter(event, data);
    });

    ipcMain.handle('close-counter', (event, data) => {
      return handleCloseCounter(event, data);
    });

    ipcMain.handle('get-counter-history', () => {
      return handleGetCounterHistory();
    });

    console.log('All IPC handlers registered successfully');

  } catch (err) {
    console.error('Error registering IPC handlers:', err);
  }
}
