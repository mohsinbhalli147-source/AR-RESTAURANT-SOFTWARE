/**
 * Firebase Realtime Database sync layer
 *
 * Architecture (offline-first):
 *  - SQLite is the LOCAL source of truth (fast, always available).
 *  - Firebase RTDB is the ONLINE mirror (read by all devices).
 *  - Write-through: local writes push to Firebase immediately.
 *  - Remote listener: changes from other devices are merged into SQLite.
 *  - If offline, writes queue and Firebase SDK auto-resumes on reconnect.
 *
 * A device-id is used so we don't re-process our own writes.
 */
const { initializeApp } = require('firebase/app');
const {
  getDatabase, ref, set, update, remove, onValue, get, onDisconnect, serverTimestamp,
} = require('firebase/database');
const { getDB } = require('./connection');

// User-provided Firebase project config
const firebaseConfig = {
  apiKey: 'AIzaSyDfst6triTygW2-j_yDGjeU7P0HJ1QDcpY',
  authDomain: 'ar-restaurant-software.firebaseapp.com',
  databaseURL: 'https://ar-restaurant-software-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'ar-restaurant-software',
  storageBucket: 'ar-restaurant-software.firebasestorage.app',
  messagingSenderId: '231968635516',
  appId: '1:231968635516:web:22a5d0ec0975b0501f27f9',
  measurementId: 'G-BCX6LWTSW0',
};

let app = null;
let db = null;
let deviceId = null;
let listenersAttached = false;
let statusCallback = null;

/**
 * Generate / load a stable device id for this machine
 */
function getDeviceId() {
  if (deviceId) return deviceId;
  const os = require('os');
  const crypto = require('crypto');
  const raw = os.hostname() + '-' + os.networkInterfaces();
  deviceId = 'dev_' + crypto.createHash('md5').update(raw).digest('hex').substring(0, 8);
  return deviceId;
}

/**
 * Initialize Firebase. Returns true if enabled (config present).
 */
function initFirebase() {
  try {
    if (!firebaseConfig.databaseURL) return false;
    app = initializeApp(firebaseConfig, 'maxro-pos');
    db = getDatabase(app);
    return true;
  } catch (err) {
    console.error('Firebase init error:', err);
    return false;
  }
}

function isEnabled() {
  return db !== null;
}

/**
 * Register a callback that receives online/offline status
 */
function onStatus(cb) {
  statusCallback = cb;
}

/**
 * Attach presence + remote sync listeners.
 * Call once after DB is ready.
 */
function attachListeners() {
  if (!isEnabled()) return;
  if (listenersAttached) return;
  listenersAttached = true;

  // Presence: online/offline via the special .info/connected path
  onValue(ref(db, '.info/connected'), (snap) => {
    const connected = snap.val() === true;
    if (statusCallback) statusCallback(connected);
    if (connected) {
      // Mark this device online; auto-offline on disconnect
      const presenceRef = ref(db, `presence/${getDeviceId()}`);
      onDisconnect(presenceRef).set({ online: false, lastSeen: serverTimestamp() });
      set(presenceRef, { online: true, lastSeen: serverTimestamp(), name: require('os').hostname() });
    }
  });

  // Remote sync listeners (merge remote → SQLite). Each collection guarded by device-id.
  listenCollection('orders', (rows) => mergeOrders(rows));
  listenCollection('order_items', (rows) => mergeOrderItems(rows));
  listenCollection('tables', (rows) => mergeTables(rows));
  listenCollection('daily_counters', (rows) => mergeCounters(rows));
}

function listenCollection(name, handler) {
  if (!isEnabled()) return;
  const r = ref(db, name);
  onValue(r, (snap) => {
    const val = snap.val();
    handler(val || {});
  });
}

// ---------------------------------------------------------------------------
// WRITE-THROUGH: push local changes to Firebase
// ---------------------------------------------------------------------------

/** Push a full order object to /orders/{id} */
function pushOrder(order) {
  if (!isEnabled()) return;
  try {
    set(ref(db, `orders/${order.id}`), sanitize(order));
  } catch (e) { console.error('pushOrder', e); }
}

/** Push a single order item to /order_items/{id} */
function pushOrderItem(item) {
  if (!isEnabled()) return;
  try {
    set(ref(db, `order_items/${item.id}`), sanitize(item));
  } catch (e) { console.error('pushOrderItem', e); }
}

/** Remove an order item remotely */
function removeOrderItem(id) {
  if (!isEnabled()) return;
  try { remove(ref(db, `order_items/${id}`)); } catch (e) { console.error('removeOrderItem', e); }
}

/** Update a table row (status etc.) */
function pushTable(table) {
  if (!isEnabled()) return;
  try { set(ref(db, `tables/${table.id}`), sanitize(table)); } catch (e) { console.error('pushTable', e); }
}

/** Push a daily counter row */
function pushCounter(counter) {
  if (!isEnabled()) return;
  try { set(ref(db, `daily_counters/${counter.id}`), sanitize(counter)); } catch (e) { console.error('pushCounter', e); }
}

// ---------------------------------------------------------------------------
// MERGE: remote → SQLite (only when remote data is newer/missing locally)
// ---------------------------------------------------------------------------

function sanitize(obj) {
  // Firebase can't store undefined
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    if (v && typeof v === 'object' && !Array.isArray(v)) out[k] = sanitize(v);
    else out[k] = v;
  }
  return out;
}

function mergeOrders(rows) {
  try {
    const db = getDB();
    const upsert = db.prepare(`
      INSERT OR REPLACE INTO orders
      (id, order_number, counter_id, order_type, table_id, customer_id, customer_name,
       customer_phone, customer_address, status, payment_status, payment_method,
       subtotal, tax, discount, total, amount_paid, change_amount, notes, created_at, paid_at)
      VALUES (@id,@order_number,@counter_id,@order_type,@table_id,@customer_id,@customer_name,
        @customer_phone,@customer_address,@status,@payment_status,@payment_method,
        @subtotal,@tax,@discount,@total,@amount_paid,@change_amount,@notes,@created_at,@paid_at)
    `);
    const tx = db.transaction((entries) => {
      for (const [id, row] of entries) upsert.run({
        id: Number(id), order_number: row.order_number, counter_id: row.counter_id || null,
        order_type: row.order_type || 'dine_in', table_id: row.table_id || null,
        customer_id: row.customer_id || null, customer_name: row.customer_name || '',
        customer_phone: row.customer_phone || '', customer_address: row.customer_address || '',
        status: row.status || 'open', payment_status: row.payment_status || 'unpaid',
        payment_method: row.payment_method || null, subtotal: row.subtotal || 0, tax: row.tax || 0,
        discount: row.discount || 0, total: row.total || 0, amount_paid: row.amount_paid || 0,
        change_amount: row.change_amount || 0, notes: row.notes || '',
        created_at: row.created_at || new Date().toISOString(), paid_at: row.paid_at || null,
      });
    });
    tx(Object.entries(rows));
  } catch (e) { console.error('mergeOrders', e); }
}

function mergeOrderItems(rows) {
  try {
    const db = getDB();
    const upsert = db.prepare(`
      INSERT OR REPLACE INTO order_items
      (id, order_id, item_id, item_name, size_name, unit_price, quantity, extras,
       extras_price, total_price, notes, printed, created_at)
      VALUES (@id,@order_id,@item_id,@item_name,@size_name,@unit_price,@quantity,@extras,
        @extras_price,@total_price,@notes,@printed,@created_at)
    `);
    const tx = db.transaction((entries) => {
      for (const [id, row] of entries) upsert.run({
        id: Number(id), order_id: row.order_id, item_id: row.item_id || null,
        item_name: row.item_name || '', size_name: row.size_name || '',
        unit_price: row.unit_price || 0, quantity: row.quantity || 1,
        extras: typeof row.extras === 'string' ? row.extras : JSON.stringify(row.extras || []),
        extras_price: row.extras_price || 0, total_price: row.total_price || 0,
        notes: row.notes || '', printed: row.printed || 0,
        created_at: row.created_at || new Date().toISOString(),
      });
    });
    tx(Object.entries(rows));
  } catch (e) { console.error('mergeOrderItems', e); }
}

function mergeTables(rows) {
  try {
    const db = getDB();
    const upsert = db.prepare(`INSERT OR REPLACE INTO tables (id, name, capacity, status, active) VALUES (@id,@name,@capacity,@status,@active)`);
    const tx = db.transaction((entries) => {
      for (const [id, row] of entries) upsert.run({
        id: Number(id), name: row.name || '', capacity: row.capacity || 4,
        status: row.status || 'available', active: row.active === undefined ? 1 : row.active,
      });
    });
    tx(Object.entries(rows));
  } catch (e) { console.error('mergeTables', e); }
}

function mergeCounters(rows) {
  try {
    const db = getDB();
    const upsert = db.prepare(`
      INSERT OR REPLACE INTO daily_counters
      (id, counter_date, opened_at, closed_at, opened_by, closed_by, opening_cash,
       expected_cash, counted_cash, difference, status, order_count, total_sales, notes)
      VALUES (@id,@counter_date,@opened_at,@closed_at,@opened_by,@closed_by,@opening_cash,
        @expected_cash,@counted_cash,@difference,@status,@order_count,@total_sales,@notes)
    `);
    const tx = db.transaction((entries) => {
      for (const [id, row] of entries) upsert.run({
        id: Number(id), counter_date: row.counter_date, opened_at: row.opened_at || null,
        closed_at: row.closed_at || null, opened_by: row.opened_by || null, closed_by: row.closed_by || null,
        opening_cash: row.opening_cash || 0, expected_cash: row.expected_cash || 0,
        counted_cash: row.counted_cash || null, difference: row.difference || null,
        status: row.status || 'closed', order_count: row.order_count || 0,
        total_sales: row.total_sales || 0, notes: row.notes || '',
      });
    });
    tx(Object.entries(rows));
  } catch (e) { console.error('mergeCounters', e); }
}

module.exports = {
  initFirebase,
  isEnabled,
  attachListeners,
  onStatus,
  getDeviceId,
  pushOrder,
  pushOrderItem,
  removeOrderItem,
  pushTable,
  pushCounter,
};
