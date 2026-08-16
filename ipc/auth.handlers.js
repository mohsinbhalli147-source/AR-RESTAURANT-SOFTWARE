/**
 * Authentication IPC Handlers
 */
const { getDB, verifyPassword, hashPassword, logAudit } = require('../database/connection');
const { validateUser } = require('../utils/validators');

/**
 * Login handler with proper error handling
 */
async function handleLogin(event, { username, password }) {
  try {
    if (!username || !password) {
      return { success: false, error: 'Username and password are required' };
    }

    const db = getDB();
    const user = db.prepare('SELECT * FROM users WHERE username = ? AND active = 1').get(username);

    if (!user) {
      return { success: false, error: 'Invalid username or password' };
    }

    // Verify hashed password
    const isValid = await verifyPassword(password, user.password);
    if (!isValid) {
      return { success: false, error: 'Invalid username or password' };
    }

    // Log the login
    logAudit(user.id, 'login', 'users', user.id);

    // Return user without password
    const { password: _, ...userWithoutPassword } = user;
    return { success: true, user: userWithoutPassword };

  } catch (err) {
    console.error('Login error:', err);
    return { success: false, error: 'Login failed. Please try again.' };
  }
}

/**
 * Save/Create user with password hashing
 */
async function handleSaveUser(event, data) {
  try {
    // Validate input
    const validation = validateUser(data);
    if (!validation.valid) {
      return { success: false, error: validation.error };
    }

    const db = getDB();

    if (data.id) {
      // Update existing user
      const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(data.id);
      if (!existing) {
        return { success: false, error: 'User not found' };
      }

      if (data.password) {
        // Hash new password
        const hashedPassword = await hashPassword(data.password);
        db.prepare('UPDATE users SET name=?, username=?, password=?, role=?, active=? WHERE id=?')
          .run(data.name, data.username, hashedPassword, data.role, data.active, data.id);
      } else {
        db.prepare('UPDATE users SET name=?, username=?, role=?, active=? WHERE id=?')
          .run(data.name, data.username, data.role, data.active, data.id);
      }

      // Log audit
      logAudit(null, 'update_user', 'users', data.id, existing, data);

    } else {
      // Create new user
      const hashedPassword = await hashPassword(data.password);
      const result = db.prepare('INSERT INTO users (name, username, password, role) VALUES (?, ?, ?, ?)')
        .run(data.name, data.username, hashedPassword, data.role);

      // Log audit
      logAudit(result.lastInsertRowid, 'create_user', 'users', result.lastInsertRowid, null, data);
    }

    return { success: true };

  } catch (err) {
    console.error('Save user error:', err);
    return { success: false, error: 'Failed to save user' };
  }
}

/**
 * Delete user
 */
function handleDeleteUser(event, id) {
  try {
    if (!id) {
      return { success: false, error: 'User ID is required' };
    }

    const db = getDB();
    const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!existing) {
      return { success: false, error: 'User not found' };
    }

    db.prepare('DELETE FROM users WHERE id=?').run(id);
    logAudit(null, 'delete_user', 'users', id, existing, null);

    return { success: true };

  } catch (err) {
    console.error('Delete user error:', err);
    return { success: false, error: 'Failed to delete user' };
  }
}

/**
 * Get all users
 */
function handleGetUsers() {
  try {
    const db = getDB();
    const users = db.prepare('SELECT id, name, username, role, active, created_at FROM users').all();
    return { success: true, data: users };

  } catch (err) {
    console.error('Get users error:', err);
    return { success: false, error: 'Failed to fetch users' };
  }
}

module.exports = {
  handleLogin,
  handleSaveUser,
  handleDeleteUser,
  handleGetUsers
};
