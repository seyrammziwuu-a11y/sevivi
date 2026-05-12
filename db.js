/**
 * ============================================================
 *  db.js — Sevivi Juice  |  Client-Side Database
 * ============================================================
 *
 *  Tables (localStorage keys):
 *  ┌─────────────────────┬──────────────────────────────────┐
 *  │ sevivi_users        │ Registered accounts              │
 *  │ sevivi_session      │ Active login session             │
 *  │ sevivi_products     │ Juice product catalogue          │
 *  │ sevivi_orders       │ Customer orders                  │
 *  │ sevivi_messages     │ Contact form submissions         │
 *  └─────────────────────┴──────────────────────────────────┘
 *
 *  All data is stored as JSON in the browser's localStorage.
 *  Each table is an array of record objects.
 *  Every record has a unique auto-generated `id` field.
 * ============================================================
 */

'use strict';

/* ══════════════════════════════════════════════════════════
   SECTION 1 — TABLE KEYS
══════════════════════════════════════════════════════════ */

const DB = {
  USERS:    'sevivi_users',
  SESSION:  'sevivi_session',
  PRODUCTS: 'sevivi_products',
  ORDERS:   'sevivi_orders',
  MESSAGES: 'sevivi_messages',
};


/* ══════════════════════════════════════════════════════════
   SECTION 2 — CORE HELPERS
══════════════════════════════════════════════════════════ */

/** Generate a unique ID  e.g. "usr_1714000000000_4f2a" */
function dbGenId(prefix) {
  return (prefix || 'id') + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
}

/** Read a table (returns array) */
function dbRead(table) {
  try {
    return JSON.parse(localStorage.getItem(table) || '[]');
  } catch (e) {
    return [];
  }
}

/** Write a table (saves array) */
function dbWrite(table, data) {
  localStorage.setItem(table, JSON.stringify(data));
}

/** Insert a new record — returns the saved record */
function dbInsert(table, record) {
  const rows = dbRead(table);
  const newRecord = Object.assign({ id: dbGenId(table.replace('sevivi_', '')) }, record, {
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  rows.push(newRecord);
  dbWrite(table, rows);
  return newRecord;
}

/** Find records matching a filter function */
function dbFind(table, filterFn) {
  return dbRead(table).filter(filterFn);
}

/** Find one record */
function dbFindOne(table, filterFn) {
  return dbRead(table).find(filterFn) || null;
}

/** Update records matching a filter — returns updated count */
function dbUpdate(table, filterFn, changes) {
  const rows = dbRead(table);
  let count = 0;
  const updated = rows.map(function(row) {
    if (filterFn(row)) {
      count++;
      return Object.assign({}, row, changes, { updatedAt: new Date().toISOString() });
    }
    return row;
  });
  dbWrite(table, updated);
  return count;
}

/** Delete records matching a filter — returns deleted count */
function dbDelete(table, filterFn) {
  const rows = dbRead(table);
  const remaining = rows.filter(function(r) { return !filterFn(r); });
  dbWrite(table, remaining);
  return rows.length - remaining.length;
}

/** Count records in a table */
function dbCount(table) {
  return dbRead(table).length;
}

/** Clear an entire table */
function dbClear(table) {
  localStorage.removeItem(table);
}

/** Export all tables as a JSON string (for backup) */
function dbExport() {
  const snapshot = {};
  Object.values(DB).forEach(function(key) {
    snapshot[key] = dbRead(key);
  });
  return JSON.stringify(snapshot, null, 2);
}

/** Import from a JSON backup string */
function dbImport(jsonString) {
  try {
    const snapshot = JSON.parse(jsonString);
    Object.keys(snapshot).forEach(function(key) {
      dbWrite(key, snapshot[key]);
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, msg: 'Invalid backup file.' };
  }
}


/* ══════════════════════════════════════════════════════════
   SECTION 3 — USERS TABLE
   Schema:
   {
     id, fullName, username, email, password (base64),
     role ('customer'|'admin'), createdAt, updatedAt
   }
══════════════════════════════════════════════════════════ */

const Users = {

  /** Create a new user account */
  create: function(fullName, username, email, password, role) {
    if (!fullName || !username || !email || !password)
      return { ok: false, msg: 'All fields are required.' };
    if (Users.findByEmail(email))
      return { ok: false, msg: 'Email already registered.' };
    if (Users.findByUsername(username))
      return { ok: false, msg: 'Username already taken.' };
    if (password.length < 6)
      return { ok: false, msg: 'Password must be at least 6 characters.' };

    const user = dbInsert(DB.USERS, {
      fullName:  fullName.trim(),
      username:  username.trim().toLowerCase(),
      email:     email.trim().toLowerCase(),
      password:  btoa(password),
      role:      role || 'customer',
    });
    return { ok: true, user: user };
  },

  /** Verify credentials and return user */
  authenticate: function(emailOrUsername, password) {
    const rows = dbRead(DB.USERS);
    const user = rows.find(function(u) {
      return u.email === emailOrUsername.toLowerCase() ||
             u.username === emailOrUsername.toLowerCase();
    });
    if (!user)          return { ok: false, msg: 'No account found.' };
    if (atob(user.password) !== password)
                        return { ok: false, msg: 'Incorrect password.' };
    return { ok: true, user: user };
  },

  /** Find by email */
  findByEmail: function(email) {
    return dbFindOne(DB.USERS, function(u) {
      return u.email === email.toLowerCase();
    });
  },

  /** Find by username */
  findByUsername: function(username) {
    return dbFindOne(DB.USERS, function(u) {
      return u.username === username.toLowerCase();
    });
  },

  /** Find by id */
  findById: function(id) {
    return dbFindOne(DB.USERS, function(u) { return u.id === id; });
  },

  /** Get all users */
  all: function() { return dbRead(DB.USERS); },

  /** Update password */
  resetPassword: function(email, newPassword) {
    if (!email || !newPassword)
      return { ok: false, msg: 'Email and new password required.' };
    if (newPassword.length < 6)
      return { ok: false, msg: 'Password must be at least 6 characters.' };
    const n = dbUpdate(DB.USERS,
      function(u) { return u.email === email.toLowerCase(); },
      { password: btoa(newPassword) }
    );
    return n > 0 ? { ok: true } : { ok: false, msg: 'Email not found.' };
  },

  /** Delete a user */
  delete: function(id) {
    return dbDelete(DB.USERS, function(u) { return u.id === id; });
  },

  /** Total count */
  count: function() { return dbCount(DB.USERS); },
};


/* ══════════════════════════════════════════════════════════
   SECTION 4 — SESSION TABLE
   Schema: { id, username, email, fullName }
══════════════════════════════════════════════════════════ */

const Session = {

  /** Save session after login */
  set: function(user) {
    const s = { id: user.id, username: user.username, email: user.email, fullName: user.fullName };
    localStorage.setItem(DB.SESSION, JSON.stringify(s));
  },

  /** Get current session (null if not logged in) */
  get: function() {
    try { return JSON.parse(localStorage.getItem(DB.SESSION) || 'null'); }
    catch (e) { return null; }
  },

  /** Check if logged in */
  active: function() { return Session.get() !== null; },

  /** Destroy session (logout) */
  clear: function() { localStorage.removeItem(DB.SESSION); },
};


/* ══════════════════════════════════════════════════════════
   SECTION 5 — PRODUCTS TABLE
   Schema:
   {
     id, name, emoji, description, ingredients,
     tags (array), sizes (array of {size, price}),
     badge ('Best Seller'|'New'|''), available (bool),
     createdAt, updatedAt
   }
══════════════════════════════════════════════════════════ */

const Products = {

  /** Seed default products if table is empty */
  seed: function() {
    if (dbCount(DB.PRODUCTS) > 0) return;

    var defaults = [
      {
        name:        'Watermelon & Ginger',
        emoji:       '🍉',
        description: 'Refreshing and hydrating with a spicy ginger kick. Perfect for any time of day.',
        ingredients: 'Fresh Watermelon, Ginger Root, Lime Juice',
        tags:        ['hydrating', 'refreshing', 'spicy'],
        sizes:       [{ size: '250ml', price: 10 }, { size: '500ml', price: 15 }, { size: '1L', price: 25 }],
        badge:       'Best Seller',
        available:   true,
      },
      {
        name:        'Pineapple, Cucumber & Ginger',
        emoji:       '🍍',
        description: 'Tropical sweetness meets cooling cucumber. A detox dream in a glass.',
        ingredients: 'Fresh Pineapple, Cucumber, Ginger Root, Mint',
        tags:        ['detox', 'tropical', 'cooling'],
        sizes:       [{ size: '250ml', price: 10 }, { size: '500ml', price: 15 }, { size: '1L', price: 25 }],
        badge:       '',
        available:   true,
      },
      {
        name:        'Carrot, Pineapple & Ginger',
        emoji:       '🥕',
        description: 'Rich in vitamins with a sweet tropical twist. Nourish from the inside out.',
        ingredients: 'Fresh Carrot, Pineapple, Ginger Root, Orange Juice',
        tags:        ['vitamins', 'tropical', 'nourishing'],
        sizes:       [{ size: '250ml', price: 10 }, { size: '500ml', price: 15 }, { size: '1L', price: 25 }],
        badge:       '',
        available:   true,
      },
      {
        name:        'Strawberry, Watermelon, Beetroot & Ginger',
        emoji:       '🍓',
        description: 'Antioxidant powerhouse with deep berry flavors. Bold, beautiful, nutritious.',
        ingredients: 'Strawberry, Watermelon, Beetroot, Ginger Root, Lemon',
        tags:        ['antioxidant', 'bold', 'berry'],
        sizes:       [{ size: '250ml', price: 12 }, { size: '500ml', price: 18 }, { size: '1L', price: 30 }],
        badge:       'New',
        available:   true,
      },
    ];

    defaults.forEach(function(p) { dbInsert(DB.PRODUCTS, p); });
  },

  /** Get all products */
  all: function() { return dbRead(DB.PRODUCTS); },

  /** Get available products only */
  available: function() {
    return dbFind(DB.PRODUCTS, function(p) { return p.available; });
  },

  /** Find by id */
  findById: function(id) {
    return dbFindOne(DB.PRODUCTS, function(p) { return p.id === id; });
  },

  /** Add a new product */
  create: function(data) {
    return dbInsert(DB.PRODUCTS, data);
  },

  /** Update a product */
  update: function(id, changes) {
    return dbUpdate(DB.PRODUCTS, function(p) { return p.id === id; }, changes);
  },

  /** Toggle availability */
  toggleAvailable: function(id) {
    const p = Products.findById(id);
    if (!p) return false;
    dbUpdate(DB.PRODUCTS, function(r) { return r.id === id; }, { available: !p.available });
    return true;
  },

  /** Delete a product */
  delete: function(id) {
    return dbDelete(DB.PRODUCTS, function(p) { return p.id === id; });
  },

  /** Count */
  count: function() { return dbCount(DB.PRODUCTS); },
};


/* ══════════════════════════════════════════════════════════
   SECTION 6 — ORDERS TABLE
   Schema:
   {
     id, productName, productEmoji, size, qty, unitPrice,
     totalPrice, customerName, customerEmail, customerPhone,
     deliveryAddress, city, deliveryTime, notes,
     status ('pending'|'confirmed'|'delivered'|'cancelled'),
     userId (optional), createdAt, updatedAt
   }
══════════════════════════════════════════════════════════ */

const Orders = {

  /** Place a new order */
  create: function(data) {
    var record = Object.assign({}, data, { status: data.status || 'pending' });
    return dbInsert(DB.ORDERS, record);
  },

  /** Get all orders */
  all: function() { return dbRead(DB.ORDERS); },

  /** Get orders for a specific user */
  byUser: function(userId) {
    return dbFind(DB.ORDERS, function(o) { return o.userId === userId; });
  },

  /** Get orders by status */
  byStatus: function(status) {
    return dbFind(DB.ORDERS, function(o) { return o.status === status; });
  },

  /** Find by id */
  findById: function(id) {
    return dbFindOne(DB.ORDERS, function(o) { return o.id === id; });
  },

  /** Update order status */
  updateStatus: function(id, status) {
    return dbUpdate(DB.ORDERS, function(o) { return o.id === id; }, { status: status });
  },

  /** Delete an order */
  delete: function(id) {
    return dbDelete(DB.ORDERS, function(o) { return o.id === id; });
  },

  /** Total revenue (delivered orders) */
  totalRevenue: function() {
    return dbFind(DB.ORDERS, function(o) { return o.status === 'delivered'; })
      .reduce(function(sum, o) { return sum + (o.totalPrice || 0); }, 0);
  },

  /** Count */
  count: function() { return dbCount(DB.ORDERS); },

  /** Count by status */
  countByStatus: function(status) {
    return dbFind(DB.ORDERS, function(o) { return o.status === status; }).length;
  },
};


/* ══════════════════════════════════════════════════════════
   SECTION 7 — MESSAGES TABLE
   Schema:
   {
     id, name, email, phone, subject, message,
     read (bool), createdAt, updatedAt
   }
══════════════════════════════════════════════════════════ */

const Messages = {

  /** Save a contact form submission */
  create: function(data) {
    return dbInsert(DB.MESSAGES, Object.assign({ read: false }, data));
  },

  /** Get all messages */
  all: function() { return dbRead(DB.MESSAGES); },

  /** Get unread messages */
  unread: function() {
    return dbFind(DB.MESSAGES, function(m) { return !m.read; });
  },

  /** Mark as read */
  markRead: function(id) {
    return dbUpdate(DB.MESSAGES, function(m) { return m.id === id; }, { read: true });
  },

  /** Delete a message */
  delete: function(id) {
    return dbDelete(DB.MESSAGES, function(m) { return m.id === id; });
  },

  /** Count */
  count: function() { return dbCount(DB.MESSAGES); },

  /** Unread count */
  unreadCount: function() {
    return dbFind(DB.MESSAGES, function(m) { return !m.read; }).length;
  },
};


/* ══════════════════════════════════════════════════════════
   SECTION 8 — DATABASE STATS
══════════════════════════════════════════════════════════ */

const DBStats = {
  summary: function() {
    return {
      users:         Users.count(),
      products:      Products.count(),
      orders:        Orders.count(),
      pendingOrders: Orders.countByStatus('pending'),
      messages:      Messages.count(),
      unreadMsgs:    Messages.unreadCount(),
      revenue:       Orders.totalRevenue(),
    };
  },
};


/* ══════════════════════════════════════════════════════════
   SECTION 9 — INITIALISE (seed products on first load)
══════════════════════════════════════════════════════════ */

(function dbInit() {
  Products.seed();
})();
