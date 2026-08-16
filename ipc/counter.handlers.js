/**
 * Daily Counter IPC Handlers
 * Roz 1 se start: open today's counter with opening cash.
 * Close: count cash, compute expected vs counted, show difference.
 * Status: live order count + sales for today.
 */
const { getDB } = require('../database/connection');
const firebase = require('../database/firebase');

function today() {
  return new Date().toISOString().split('T')[0];
}

/**
 * Get today's counter status with live sales totals
 */
function handleGetCounterStatus() {
  try {
    const db = getDB();
    const todayStr = today();
    const counter = db.prepare('SELECT * FROM daily_counters WHERE counter_date=?').get(todayStr);

    if (!counter) {
      return { success: true, data: { status: 'not_opened', counter_date: todayStr, order_count: 0, total_sales: 0 } };
    }

    // Live recount from today's paid orders
    const paid = db.prepare("SELECT COUNT(*) as cnt, COALESCE(SUM(total),0) as sales FROM orders WHERE counter_id=? AND payment_status='paid'").get(counter.id);
    const cashSales = db.prepare("SELECT COALESCE(SUM(total),0) as cash FROM orders WHERE counter_id=? AND payment_status='paid' AND payment_method='cash'").get(counter.id);
    const openOrders = db.prepare("SELECT COUNT(*) as cnt FROM orders WHERE counter_id=? AND status='open'").get(counter.id);

    const expectedCash = (counter.opening_cash || 0) + (cashSales.cash || 0);

    return {
      success: true,
      data: {
        ...counter,
        order_count: paid.cnt,
        total_sales: paid.sales,
        expected_cash: expectedCash,
        open_orders: openOrders.cnt,
      }
    };
  } catch (err) {
    console.error('Get counter status error:', err);
    return { success: false, error: 'Failed to fetch counter status' };
  }
}

/**
 * Open counter for today
 */
function handleOpenCounter(event, data) {
  try {
    const db = getDB();
    const todayStr = today();
    const openingCash = parseFloat(data?.opening_cash || 0);
    const openedBy = data?.opened_by || 'Unknown';

    const existing = db.prepare('SELECT * FROM daily_counters WHERE counter_date=?').get(todayStr);
    if (existing && existing.status === 'open') {
      return { success: false, error: 'Counter already open for today' };
    }

    const result = db.prepare(`
      INSERT INTO daily_counters (counter_date, opened_at, opened_by, opening_cash, status)
      VALUES (?, datetime('now'), ?, ?, 'open')
    `).run(todayStr, openedBy, openingCash);

    const counter = db.prepare('SELECT * FROM daily_counters WHERE id=?').get(result.lastInsertRowid);
    firebase.pushCounter(counter);

    return { success: true, data: counter };
  } catch (err) {
    console.error('Open counter error:', err);
    return { success: false, error: 'Failed to open counter' };
  }
}

/**
 * Close counter for today — count cash, compute difference
 */
function handleCloseCounter(event, data) {
  try {
    const db = getDB();
    const todayStr = today();
    const counter = db.prepare('SELECT * FROM daily_counters WHERE counter_date=?').get(todayStr);
    if (!counter) return { success: false, error: 'No counter for today' };
    if (counter.status === 'closed') return { success: false, error: 'Counter already closed' };

    const countedCash = parseFloat(data?.counted_cash || 0);
    const notes = data?.notes || '';
    const closedBy = data?.closed_by || 'Unknown';

    // Recompute expected from paid cash orders
    const cashSales = db.prepare("SELECT COALESCE(SUM(total),0) as cash FROM orders WHERE counter_id=? AND payment_status='paid' AND payment_method='cash'").get(counter.id);
    const allSales = db.prepare("SELECT COUNT(*) as cnt, COALESCE(SUM(total),0) as sales FROM orders WHERE counter_id=? AND payment_status='paid'").get(counter.id);
    const expected = (counter.opening_cash || 0) + (cashSales.cash || 0);
    const difference = countedCash - expected;

    db.prepare(`
      UPDATE daily_counters SET closed_at=datetime('now'), closed_by=?, counted_cash=?, expected_cash=?, difference=?, notes=?, status='closed', order_count=?, total_sales=? WHERE id=?
    `).run(closedBy, countedCash, expected, difference, notes, allSales.cnt, allSales.sales, counter.id);

    const updated = db.prepare('SELECT * FROM daily_counters WHERE id=?').get(counter.id);
    firebase.pushCounter(updated);

    return { success: true, data: updated };
  } catch (err) {
    console.error('Close counter error:', err);
    return { success: false, error: 'Failed to close counter' };
  }
}

/**
 * Get counter history (last 60 days)
 */
function handleGetCounterHistory() {
  try {
    const db = getDB();
    const history = db.prepare('SELECT * FROM daily_counters ORDER BY counter_date DESC LIMIT 60').all();
    return { success: true, data: history };
  } catch (err) {
    console.error('Get counter history error:', err);
    return { success: false, error: 'Failed to fetch counter history' };
  }
}

module.exports = {
  handleGetCounterStatus,
  handleOpenCounter,
  handleCloseCounter,
  handleGetCounterHistory
};
