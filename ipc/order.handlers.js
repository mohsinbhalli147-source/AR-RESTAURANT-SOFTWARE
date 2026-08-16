/**
 * Order IPC Handlers
 */
const { getDB, logAudit } = require('../database/connection');
const { validateOrder, validateOrderItems } = require('../utils/validators');
const firebase = require('../database/firebase');

/**
 * Get orders with filters
 */
function handleGetOrders(event, filters) {
  try {
    const db = getDB();
    let query = `SELECT o.*, c.name as customer_name_ref FROM orders o LEFT JOIN customers c ON o.customer_id = c.id`;
    const params = [];
    
    if (filters) {
      const conditions = [];
      if (filters.status) { conditions.push('o.status = ?'); params.push(filters.status); }
      if (filters.date) { conditions.push("date(o.created_at) = ?"); params.push(filters.date); }
      if (filters.type) { conditions.push('o.order_type = ?'); params.push(filters.type); }
      if (conditions.length) query += ' WHERE ' + conditions.join(' AND ');
    }
    
    query += ' ORDER BY o.created_at DESC';
    if (filters && filters.limit) { query += ' LIMIT ?'; params.push(filters.limit); }
    
    const orders = db.prepare(query).all(...params);
    const getItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
    
    return { success: true, data: orders.map(o => ({ ...o, items: getItems.all(o.id) })) };

  } catch (err) {
    console.error('Get orders error:', err);
    return { success: false, error: 'Failed to fetch orders' };
  }
}

/**
 * Get single order by ID
 */
function handleGetOrder(event, id) {
  try {
    if (!id) {
      return { success: false, error: 'Order ID is required' };
    }

    const db = getDB();
    const order = db.prepare('SELECT * FROM orders WHERE id=?').get(id);
    
    if (!order) {
      return { success: false, error: 'Order not found' };
    }
    
    order.items = db.prepare('SELECT * FROM order_items WHERE order_id=?').all(id);
    return { success: true, data: order };

  } catch (err) {
    console.error('Get order error:', err);
    return { success: false, error: 'Failed to fetch order' };
  }
}

/**
 * Create new order
 */
function handleCreateOrder(event, data) {
  try {
    // Validate input
    const validation = validateOrder(data);
    if (!validation.valid) {
      return { success: false, error: validation.error };
    }

    const db = getDB();
    const num = generateOrderNumber(db);

    // Link to today's open counter (if any)
    const todayCounter = db.prepare("SELECT id FROM daily_counters WHERE status='open' ORDER BY opened_at DESC LIMIT 1").get();
    const counterId = todayCounter ? todayCounter.id : null;

    const result = db.prepare(`
      INSERT INTO orders (order_number, counter_id, order_type, table_id, customer_id, customer_name, customer_phone, customer_address, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      num, 
      counterId,
      data.order_type, 
      data.table_id || null, 
      data.customer_id || null,
      data.customer_name || '', 
      data.customer_phone || '', 
      data.customer_address || '', 
      data.notes || ''
    );
  
    if (data.table_id) {
      db.prepare("UPDATE tables SET status='occupied' WHERE id=?").run(data.table_id);
      const t = db.prepare('SELECT * FROM tables WHERE id=?').get(data.table_id);
      firebase.pushTable(t);
    }

    // Log audit
    logAudit(null, 'create_order', 'orders', result.lastInsertRowid, null, { order_number: num, order_type: data.order_type });

    // Push to Firebase for cross-device sync
    const order = db.prepare('SELECT * FROM orders WHERE id=?').get(result.lastInsertRowid);
    firebase.pushOrder(order);
  
    return { success: true, id: result.lastInsertRowid, order_number: num };

  } catch (err) {
    console.error('Create order error:', err);
    return { success: false, error: 'Failed to create order' };
  }
}

/**
 * Add items to order
 */
function handleAddOrderItems(event, { order_id, items }) {
  try {
    if (!order_id || !items) {
      return { success: false, error: 'Order ID and items are required' };
    }

    // Validate items
    const validation = validateOrderItems(items);
    if (!validation.valid) {
      return { success: false, error: validation.error };
    }

    const db = getDB();
    const ins = db.prepare(`
      INSERT INTO order_items (order_id, item_id, item_name, size_name, unit_price, quantity, extras, extras_price, total_price, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const insertedIds = [];
    const tx = db.transaction((itemList) => {
      for (const item of itemList) {
        const r = ins.run(
          order_id, 
          item.item_id, 
          item.item_name, 
          item.size_name || '', 
          item.unit_price, 
          item.quantity,
          JSON.stringify(item.extras || []), 
          item.extras_price || 0, 
          item.total_price, 
          item.notes || ''
        );
        insertedIds.push(r.lastInsertRowid);
      }
    });
    
    tx(items);
    updateOrderTotals(order_id);

    // Reduce inventory
    for (const item of items) {
      reduceInventory(db, item.item_id, item.quantity);
    }

    // Push new items + updated order to Firebase
    insertedIds.forEach(id => {
      const it = db.prepare('SELECT * FROM order_items WHERE id=?').get(id);
      if (it) firebase.pushOrderItem(it);
    });
    const updatedOrder = db.prepare('SELECT * FROM orders WHERE id=?').get(order_id);
    if (updatedOrder) firebase.pushOrder(updatedOrder);

    logAudit(null, 'add_order_items', 'order_items', order_id, null, { item_count: items.length });
  
    return { success: true };

  } catch (err) {
    console.error('Add order items error:', err);
    return { success: false, error: 'Failed to add items to order' };
  }
}

/**
 * Remove item from order
 */
function handleRemoveOrderItem(event, itemId) {
  try {
    if (!itemId) {
      return { success: false, error: 'Item ID is required' };
    }

    const db = getDB();
    const item = db.prepare('SELECT * FROM order_items WHERE id=?').get(itemId);
    
    if (!item) {
      return { success: false, error: 'Item not found' };
    }
    
    db.prepare('DELETE FROM order_items WHERE id=?').run(itemId);
    updateOrderTotals(item.order_id);
    firebase.removeOrderItem(itemId);
    const updatedOrder = db.prepare('SELECT * FROM orders WHERE id=?').get(item.order_id);
    if (updatedOrder) firebase.pushOrder(updatedOrder);
    
    logAudit(null, 'remove_order_item', 'order_items', itemId, item, null);
  
    return { success: true };

  } catch (err) {
    console.error('Remove order item error:', err);
    return { success: false, error: 'Failed to remove item' };
  }
}

/**
 * Update order item quantity
 */
function handleUpdateOrderItemQty(event, { id, quantity }) {
  try {
    if (!id || quantity === undefined) {
      return { success: false, error: 'Item ID and quantity are required' };
    }

    if (quantity < 1) {
      return { success: false, error: 'Quantity must be at least 1' };
    }

    const db = getDB();
    const item = db.prepare('SELECT * FROM order_items WHERE id=?').get(id);
    
    if (!item) {
      return { success: false, error: 'Item not found' };
    }
    
    const newTotal = (item.unit_price + item.extras_price) * quantity;
    db.prepare('UPDATE order_items SET quantity=?, total_price=? WHERE id=?').run(quantity, newTotal, id);
    updateOrderTotals(item.order_id);
    firebase.pushOrderItem(db.prepare('SELECT * FROM order_items WHERE id=?').get(id));
    firebase.pushOrder(db.prepare('SELECT * FROM orders WHERE id=?').get(item.order_id));
    
    logAudit(null, 'update_item_qty', 'order_items', id, { old_qty: item.quantity }, { new_qty: quantity });
  
    return { success: true };

  } catch (err) {
    console.error('Update order item qty error:', err);
    return { success: false, error: 'Failed to update quantity' };
  }
}

/**
 * Complete payment
 */
function handleCompletePayment(event, { order_id, payment_method, amount_paid, discount }) {
  try {
    if (!order_id || !payment_method || amount_paid === undefined) {
      return { success: false, error: 'Order ID, payment method, and amount are required' };
    }

    const db = getDB();
    const order = db.prepare('SELECT * FROM orders WHERE id=?').get(order_id);
    
    if (!order) {
      return { success: false, error: 'Order not found' };
    }
  
    const discountAmt = discount || 0;
    const total = order.total - discountAmt;
    const change = amount_paid - total;

    if (amount_paid < total) {
      return { success: false, error: 'Amount paid is less than total' };
    }

    db.prepare(`
      UPDATE orders 
      SET status='closed', payment_status='paid', payment_method=?, amount_paid=?, change_amount=?, discount=?, total=?, paid_at=CURRENT_TIMESTAMP 
      WHERE id=?
    `).run(payment_method, amount_paid, change, discountAmt, total, order_id);
  
    if (order.table_id) {
      db.prepare("UPDATE tables SET status='available' WHERE id=?").run(order.table_id);
      const t = db.prepare('SELECT * FROM tables WHERE id=?').get(order.table_id);
      firebase.pushTable(t);
    }

    // Update customer stats
    if (order.customer_id) {
      db.prepare('UPDATE customers SET total_orders=total_orders+1, total_spent=total_spent+? WHERE id=?').run(total, order.customer_id);
    }

    // Push updated order to Firebase
    firebase.pushOrder(db.prepare('SELECT * FROM orders WHERE id=?').get(order_id));

    logAudit(null, 'complete_payment', 'orders', order_id, { old_status: order.status }, { new_status: 'closed', payment_method, amount_paid });
  
    return { success: true, change };

  } catch (err) {
    console.error('Complete payment error:', err);
    return { success: false, error: 'Failed to complete payment' };
  }
}

/**
 * Cancel order
 */
function handleCancelOrder(event, order_id) {
  try {
    if (!order_id) {
      return { success: false, error: 'Order ID is required' };
    }

    const db = getDB();
    const order = db.prepare('SELECT * FROM orders WHERE id=?').get(order_id);
    
    if (!order) {
      return { success: false, error: 'Order not found' };
    }
    
    db.prepare("UPDATE orders SET status='cancelled' WHERE id=?").run(order_id);
    firebase.pushOrder(db.prepare('SELECT * FROM orders WHERE id=?').get(order_id));
    
    if (order && order.table_id) {
      db.prepare("UPDATE tables SET status='available' WHERE id=?").run(order.table_id);
      const t = db.prepare('SELECT * FROM tables WHERE id=?').get(order.table_id);
      firebase.pushTable(t);
    }

    logAudit(null, 'cancel_order', 'orders', order_id, { old_status: order.status }, { new_status: 'cancelled' });
  
    return { success: true };

  } catch (err) {
    console.error('Cancel order error:', err);
    return { success: false, error: 'Failed to cancel order' };
  }
}

/**
 * Mark items as printed
 */
function handleMarkItemsPrinted(event, order_id) {
  try {
    if (!order_id) {
      return { success: false, error: 'Order ID is required' };
    }

    const db = getDB();
    db.prepare('UPDATE order_items SET printed=1 WHERE order_id=?').run(order_id);
    // Push updated items to Firebase so other devices know they're printed
    const items = db.prepare('SELECT * FROM order_items WHERE order_id=?').all(order_id);
    items.forEach(it => firebase.pushOrderItem(it));
    return { success: true };

  } catch (err) {
    console.error('Mark items printed error:', err);
    return { success: false, error: 'Failed to mark items as printed' };
  }
}

// Helper functions
function generateOrderNumber(db) {
  const now = new Date();
  const prefix = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`;
  const last = db.prepare("SELECT order_number FROM orders WHERE order_number LIKE ? ORDER BY id DESC LIMIT 1").get(`${prefix}%`);
  const seq = last ? parseInt(last.order_number.substring(8)) + 1 : 1;
  return `${prefix}${String(seq).padStart(4, '0')}`;
}

function updateOrderTotals(order_id) {
  const db = getDB();
  const settings = db.prepare('SELECT key, value FROM settings').all();
  const taxRate = parseFloat(settings.find(s => s.key === 'tax_rate')?.value || 0) / 100;
  const items = db.prepare('SELECT SUM(total_price) as sub FROM order_items WHERE order_id=?').get(order_id);
  const sub = items.sub || 0;
  const tax = sub * taxRate;
  const total = sub + tax;
  db.prepare('UPDATE orders SET subtotal=?, tax=?, total=? WHERE id=?').run(sub, tax, total, order_id);
}

function reduceInventory(db, item_id, quantity) {
  const recipes = db.prepare('SELECT * FROM recipes WHERE menu_item_id=?').all(item_id);
  for (const recipe of recipes) {
    db.prepare('UPDATE inventory SET quantity=MAX(0, quantity-?) WHERE id=?').run(recipe.quantity * quantity, recipe.inventory_id);
  }
}

module.exports = {
  handleGetOrders,
  handleGetOrder,
  handleCreateOrder,
  handleAddOrderItems,
  handleRemoveOrderItem,
  handleUpdateOrderItemQty,
  handleCompletePayment,
  handleCancelOrder,
  handleMarkItemsPrinted
};
