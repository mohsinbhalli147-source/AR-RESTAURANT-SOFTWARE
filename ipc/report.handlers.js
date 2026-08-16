/**
 * Report IPC Handlers
 */
const { getDB } = require('../database/connection');

/**
 * Get report data
 */
function handleGetReport(event, { type, startDate, endDate }) {
  try {
    const db = getDB();

    if (type === 'daily') {
      const date = startDate || new Date().toISOString().split('T')[0];
      const sales = db.prepare("SELECT SUM(total) as total, COUNT(*) as count FROM orders WHERE payment_status='paid' AND date(paid_at)=?").get(date);
      const byType = db.prepare("SELECT order_type, SUM(total) as total, COUNT(*) as count FROM orders WHERE payment_status='paid' AND date(paid_at)=? GROUP BY order_type").all(date);
      const topItems = db.prepare(`
        SELECT oi.item_name, SUM(oi.quantity) as qty, SUM(oi.total_price) as revenue
        FROM order_items oi JOIN orders o ON oi.order_id=o.id 
        WHERE payment_status='paid' AND date(o.paid_at)=?
        GROUP BY oi.item_name ORDER BY qty DESC LIMIT 10
      `).all(date);
      const expenses = db.prepare("SELECT SUM(amount) as total FROM expenses WHERE date=?").get(date);
      
      return { success: true, data: { sales, byType, topItems, expenses } };
    }

    if (type === 'monthly') {
      const month = startDate ? startDate.substring(0, 7) : new Date().toISOString().substring(0, 7);
      const sales = db.prepare("SELECT SUM(total) as total, COUNT(*) as count FROM orders WHERE payment_status='paid' AND strftime('%Y-%m', paid_at)=?").get(month);
      const daily = db.prepare("SELECT date(paid_at) as date, SUM(total) as total, COUNT(*) as count FROM orders WHERE payment_status='paid' AND strftime('%Y-%m', paid_at)=? GROUP BY date(paid_at) ORDER BY date").all(month);
      const topItems = db.prepare(`
        SELECT oi.item_name, SUM(oi.quantity) as qty, SUM(oi.total_price) as revenue
        FROM order_items oi JOIN orders o ON oi.order_id=o.id 
        WHERE payment_status='paid' AND strftime('%Y-%m', o.paid_at)=?
        GROUP BY oi.item_name ORDER BY qty DESC LIMIT 10
      `).all(month);
      const expenses = db.prepare("SELECT SUM(amount) as total FROM expenses WHERE strftime('%Y-%m', date)=?").get(month);
      
      return { success: true, data: { sales, daily, topItems, expenses } };
    }

    return { success: false, error: 'Invalid report type' };

  } catch (err) {
    console.error('Get report error:', err);
    return { success: false, error: 'Failed to generate report' };
  }
}

module.exports = {
  handleGetReport
};
