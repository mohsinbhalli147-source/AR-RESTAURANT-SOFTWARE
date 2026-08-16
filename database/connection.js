/**
 * Database Connection and Setup
 */
const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcrypt');

let db = null;

/**
 * Initialize database connection
 */
function initDatabase(app) {
  try {
    const dbPath = path.join(app.getPath('userData'), 'maxro_pos.db');
    db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    createTables();
    seedDefaultData();
    console.log('Database initialized at:', dbPath);
    return true;
  } catch (err) {
    console.error('DB init error:', err);
    return false;
  }
}

/**
 * Get database instance
 */
function getDB() {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return db;
}

/**
 * Close database connection
 */
function closeDatabase() {
  if (db) {
    db.close();
    db = null;
  }
}

/**
 * Create all tables
 */
function createTables() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT DEFAULT 'cashier',
      active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      icon TEXT DEFAULT '🍕',
      color TEXT DEFAULT '#FF6B35',
      sort_order INTEGER DEFAULT 0,
      active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS menu_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER,
      name TEXT NOT NULL,
      description TEXT,
      base_price REAL DEFAULT 0,
      image TEXT,
      has_sizes INTEGER DEFAULT 0,
      active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES categories(id)
    );

    CREATE TABLE IF NOT EXISTS item_sizes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER,
      name TEXT NOT NULL,
      price REAL NOT NULL,
      FOREIGN KEY (item_id) REFERENCES menu_items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS item_extras (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER,
      name TEXT NOT NULL,
      price REAL DEFAULT 0,
      FOREIGN KEY (item_id) REFERENCES menu_items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      capacity INTEGER DEFAULT 4,
      status TEXT DEFAULT 'available',
      active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT UNIQUE,
      address TEXT,
      total_orders INTEGER DEFAULT 0,
      total_spent REAL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT UNIQUE NOT NULL,
      counter_id INTEGER,
      order_type TEXT DEFAULT 'dine_in',
      table_id INTEGER,
      customer_id INTEGER,
      customer_name TEXT,
      customer_phone TEXT,
      customer_address TEXT,
      status TEXT DEFAULT 'open',
      payment_status TEXT DEFAULT 'unpaid',
      payment_method TEXT,
      subtotal REAL DEFAULT 0,
      tax REAL DEFAULT 0,
      discount REAL DEFAULT 0,
      total REAL DEFAULT 0,
      amount_paid REAL DEFAULT 0,
      change_amount REAL DEFAULT 0,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      paid_at DATETIME,
      FOREIGN KEY (table_id) REFERENCES tables(id),
      FOREIGN KEY (customer_id) REFERENCES customers(id)
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER,
      item_id INTEGER,
      item_name TEXT NOT NULL,
      size_name TEXT,
      unit_price REAL NOT NULL,
      quantity INTEGER DEFAULT 1,
      extras TEXT,
      extras_price REAL DEFAULT 0,
      total_price REAL NOT NULL,
      notes TEXT,
      printed INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      unit TEXT DEFAULT 'pcs',
      quantity REAL DEFAULT 0,
      min_quantity REAL DEFAULT 10,
      cost_per_unit REAL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS inventory_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inventory_id INTEGER,
      type TEXT,
      quantity REAL,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS recipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      menu_item_id INTEGER,
      inventory_id INTEGER,
      quantity REAL DEFAULT 1,
      FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE CASCADE,
      FOREIGN KEY (inventory_id) REFERENCES inventory(id)
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      description TEXT,
      amount REAL NOT NULL,
      date DATE DEFAULT (date('now')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS delivery_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER UNIQUE,
      rider_name TEXT,
      status TEXT DEFAULT 'preparing',
      estimated_time INTEGER DEFAULT 30,
      dispatched_at DATETIME,
      delivered_at DATETIME,
      FOREIGN KEY (order_id) REFERENCES orders(id)
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      action TEXT NOT NULL,
      table_name TEXT,
      record_id INTEGER,
      old_values TEXT,
      new_values TEXT,
      ip_address TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS daily_counters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      counter_date TEXT NOT NULL UNIQUE,
      opened_at DATETIME,
      closed_at DATETIME,
      opened_by TEXT,
      closed_by TEXT,
      opening_cash REAL DEFAULT 0,
      expected_cash REAL DEFAULT 0,
      counted_cash REAL,
      difference REAL,
      status TEXT DEFAULT 'closed',
      order_count INTEGER DEFAULT 0,
      total_sales REAL DEFAULT 0,
      notes TEXT
    );
  `);
}

/**
 * Seed default data
 */
async function seedDefaultData() {
  const settingsCount = db.prepare('SELECT COUNT(*) as c FROM settings').get();
  if (settingsCount.c === 0) {
    const insertSetting = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)');
    const settings = [
      ['restaurant_name', 'MAXRO PIZZA'],
      ['restaurant_address', '123 Food Street, City'],
      ['restaurant_phone', '0300-1234567'],
      ['currency', 'Rs.'],
      ['tax_rate', '0'],
      ['receipt_footer', 'Thank you for visiting MAXRO PIZZA!'],
    ];
    const insertMany = db.transaction((items) => {
      for (const item of items) insertSetting.run(item[0], item[1]);
    });
    insertMany(settings);
  }

  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get();
  if (userCount.c === 0) {
    // Hash the default password
    const hashedPassword = await bcrypt.hash('admin123', 10);
    db.prepare("INSERT INTO users (name, username, password, role) VALUES ('Admin', 'admin', ?, 'admin')")
      .run(hashedPassword);
  } else {
    // Check if admin password is plain text and update to hashed
    const adminUser = db.prepare("SELECT * FROM users WHERE username = 'admin'").get();
    if (adminUser && adminUser.password === 'admin123') {
      const hashedPassword = await bcrypt.hash('admin123', 10);
      db.prepare("UPDATE users SET password = ? WHERE username = 'admin'").run(hashedPassword);
      console.log('Admin password migrated to bcrypt hash');
    }
  }

  const catCount = db.prepare('SELECT COUNT(*) as c FROM categories').get();
  let categoryIds = {};
  if (catCount.c === 0) {
    const cats = [
      ['Pizza', '🍕', '#FF6B35'],
      ['Burgers', '🍔', '#E63946'],
      ['Fries', '🍟', '#F4A261'],
      ['Chicken', '🍗', '#E76F51'],
      ['Shawarma', '🌯', '#2A9D8F'],
      ['Drinks', '🥤', '#457B9D'],
      ['Deals', '🎁', '#6A4C93'],
      ['Desserts', '🍦', '#E9C46A'],
    ];
    const ins = db.prepare('INSERT INTO categories (name, icon, color, sort_order) VALUES (?, ?, ?, ?)');
    cats.forEach((c, i) => {
      const result = ins.run(c[0], c[1], c[2], i);
      categoryIds[c[0]] = result.lastInsertRowid;
    });
  } else {
    const cats = db.prepare('SELECT * FROM categories').all();
    cats.forEach(c => categoryIds[c.name] = c.id);
  }

  const tableCount = db.prepare('SELECT COUNT(*) as c FROM tables').get();
  if (tableCount.c === 0) {
    const ins = db.prepare("INSERT INTO tables (name, capacity) VALUES (?, ?)");
    for (let i = 1; i <= 12; i++) ins.run(`Table ${i}`, 4);
  }

  // Seed dummy menu items
  const menuItemCount = db.prepare('SELECT COUNT(*) as c FROM menu_items').get();
  if (menuItemCount.c === 0 && Object.keys(categoryIds).length > 0) {
    const items = [
      // Pizza
      ['Chicken Fajita', 'Spicy chicken with bell peppers and onions', categoryIds['Pizza'], 850, true],
      ['Pepperoni', 'Classic pepperoni with cheese', categoryIds['Pizza'], 750, true],
      ['BBQ Chicken', 'Tangy BBQ chicken with onions', categoryIds['Pizza'], 900, true],
      ['Veggie Supreme', 'Mushrooms, olives, capsicum', categoryIds['Pizza'], 700, true],
      ['Cheese Blast', 'Extra cheese lovers delight', categoryIds['Pizza'], 650, false],
      // Burgers
      ['Zinger Burger', 'Crispy chicken fillet burger', categoryIds['Burgers'], 350, false],
      ['Beef Burger', 'Juicy beef patty with cheese', categoryIds['Burgers'], 400, false],
      ['Chicken Club', 'Double chicken with bacon', categoryIds['Burgers'], 450, false],
      ['Veggie Burger', 'Plant-based patty', categoryIds['Burgers'], 300, false],
      // Fries
      ['French Fries', 'Classic salted fries', categoryIds['Fries'], 200, false],
      ['Masala Fries', 'Spiced with masala', categoryIds['Fries'], 250, false],
      ['Cheese Fries', 'Loaded with cheese sauce', categoryIds['Fries'], 300, false],
      // Chicken
      ['Chicken Wings', '6 pieces hot wings', categoryIds['Chicken'], 450, false],
      ['Chicken Strips', 'Crispy chicken strips', categoryIds['Chicken'], 350, false],
      ['Grilled Chicken', 'Half chicken grilled', categoryIds['Chicken'], 550, false],
      // Shawarma
      ['Chicken Shawarma', 'Classic chicken shawarma', categoryIds['Shawarma'], 280, false],
      ['Beef Shawarma', 'Juicy beef shawarma', categoryIds['Shawarma'], 320, false],
      ['Mix Shawarma', 'Chicken and beef mix', categoryIds['Shawarma'], 350, false],
      // Drinks
      ['Coca Cola', '500ml', categoryIds['Drinks'], 100, false],
      ['Sprite', '500ml', categoryIds['Drinks'], 100, false],
      ['Fresh Juice', 'Orange juice', categoryIds['Drinks'], 150, false],
      ['Milkshake', 'Chocolate/Vanilla', categoryIds['Drinks'], 200, false],
      ['Iced Tea', 'Lemon iced tea', categoryIds['Drinks'], 120, false],
      // Deals
      ['Family Deal', '2 large pizzas + 2 drinks', categoryIds['Deals'], 2500, false],
      ['Student Deal', '1 pizza + drink', categoryIds['Deals'], 800, false],
      ['Party Deal', '4 pizzas + wings + fries', categoryIds['Deals'], 3500, false],
      // Desserts
      ['Ice Cream', 'Vanilla/Chocolate scoop', categoryIds['Desserts'], 150, false],
      ['Brownie', 'Chocolate brownie', categoryIds['Desserts'], 200, false],
      ['Cake Slice', 'Chocolate cake slice', categoryIds['Desserts'], 180, false],
    ];
    
    const itemIns = db.prepare('INSERT INTO menu_items (name, description, category_id, base_price, has_sizes, active) VALUES (?, ?, ?, ?, ?, 1)');
    items.forEach(item => itemIns.run(item[0], item[1], item[2], item[3], item[4] ? 1 : 0));
    
    // Add sizes for pizza
    const pizzaItems = db.prepare('SELECT id, base_price FROM menu_items WHERE category_id = ?').all(categoryIds['Pizza']);
    const sizeIns = db.prepare('INSERT INTO item_sizes (item_id, name, price) VALUES (?, ?, ?)');
    pizzaItems.forEach(pizza => {
      sizeIns.run(pizza.id, 'Small', pizza.base_price * 0.8);
      sizeIns.run(pizza.id, 'Medium', pizza.base_price);
      sizeIns.run(pizza.id, 'Large', pizza.base_price * 1.3);
    });
  }

  // Seed dummy customers
  const customerCount = db.prepare('SELECT COUNT(*) as c FROM customers').get();
  if (customerCount.c === 0) {
    const customers = [
      ['Ahmed Khan', '0300-1234567', 'House 123, Street 5, Lahore'],
      ['Ali Hassan', '0321-7654321', 'Apartment 4B, Block A, Islamabad'],
      ['Sara Ahmed', '0345-9998887', 'Shop 12, Main Market, Karachi'],
      ['Usman Malik', '0312-5556667', 'Office Building, Gulberg, Lahore'],
      ['Fatima Sheikh', '0333-4445556', 'House 45, Sector F, Islamabad'],
    ];
    const custIns = db.prepare('INSERT INTO customers (name, phone, address, total_orders, total_spent) VALUES (?, ?, ?, ?, ?)');
    customers.forEach((c, i) => custIns.run(c[0], c[1], c[2], Math.floor(Math.random() * 20), Math.floor(Math.random() * 50000)));
  }

  // Seed dummy inventory
  const inventoryCount = db.prepare('SELECT COUNT(*) as c FROM inventory').get();
  if (inventoryCount.c === 0) {
    const inventory = [
      ['Chicken Breast', 'kg', 50, 20, 450],
      ['Beef Mince', 'kg', 30, 15, 550],
      ['Flour', 'kg', 100, 50, 120],
      ['Cheese', 'kg', 40, 20, 800],
      ['Tomatoes', 'kg', 25, 10, 150],
      ['Onions', 'kg', 30, 15, 80],
      ['Bell Peppers', 'kg', 15, 10, 180],
      ['Mushrooms', 'kg', 10, 5, 250],
      ['Olives', 'kg', 8, 3, 400],
      ['Lettuce', 'kg', 12, 5, 100],
      ['Burger Buns', 'pcs', 200, 100, 25],
      ['Pizza Dough', 'kg', 60, 30, 100],
      ['Cooking Oil', 'liters', 50, 20, 250],
      ['Spices Mix', 'kg', 20, 10, 300],
      ['Sauces', 'liters', 15, 5, 200],
    ];
    const invIns = db.prepare('INSERT INTO inventory (name, unit, quantity, min_quantity, cost_per_unit) VALUES (?, ?, ?, ?, ?)');
    inventory.forEach(item => invIns.run(item[0], item[1], item[2], item[3], item[4]));
  }

  // Seed dummy expenses
  const expenseCount = db.prepare('SELECT COUNT(*) as c FROM expenses').get();
  if (expenseCount.c === 0) {
    const expenses = [
      ['Utilities', 'Electricity bill', 15000],
      ['Rent', 'Shop rent', 50000],
      ['Supplies', 'Raw materials', 35000],
      ['Salaries', 'Staff wages', 80000],
      ['Maintenance', 'Equipment repair', 5000],
    ];
    const expIns = db.prepare("INSERT INTO expenses (category, description, amount, date) VALUES (?, ?, ?, date('now', '-30 days'))");
    expenses.forEach(exp => expIns.run(exp[0], exp[1], exp[2]));
  }
}

/**
 * Log audit action
 */
function logAudit(userId, action, tableName, recordId, oldValues = null, newValues = null) {
  try {
    db.prepare(`
      INSERT INTO audit_logs (user_id, action, table_name, record_id, old_values, new_values)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      userId,
      action,
      tableName,
      recordId,
      oldValues ? JSON.stringify(oldValues) : null,
      newValues ? JSON.stringify(newValues) : null
    );
  } catch (err) {
    console.error('Audit log error:', err);
  }
}

/**
 * Hash password
 */
async function hashPassword(password) {
  return await bcrypt.hash(password, 10);
}

/**
 * Verify password
 */
async function verifyPassword(password, hash) {
  return await bcrypt.compare(password, hash);
}

module.exports = {
  initDatabase,
  getDB,
  closeDatabase,
  logAudit,
  hashPassword,
  verifyPassword
};
