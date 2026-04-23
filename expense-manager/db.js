/**
 * db.js — localStorage database layer for the shared expense manager.
 *
 * Schema
 * ------
 * members  : { id, name, totalPaid, isPresent, createdAt }
 * expenses : { id, description, amount, type ('rent'|'misc'), date }
 * notifications : { id, message, timestamp, read }
 */

const DB_KEY = 'istiraha_expense_db';

function _load() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    return raw ? JSON.parse(raw) : _emptyDb();
  } catch {
    return _emptyDb();
  }
}

function _emptyDb() {
  return { members: [], expenses: [], notifications: [] };
}

function _save(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

// ── Members ────────────────────────────────────────────────────────────────

function getMembers() {
  return _load().members;
}

function addMember(name) {
  const db = _load();
  const member = {
    id: crypto.randomUUID(),
    name: name.trim(),
    totalPaid: 0,
    isPresent: false,
    createdAt: new Date().toISOString(),
  };
  db.members.push(member);
  _save(db);
  return member;
}

function updateMemberPayment(id, amount) {
  const db = _load();
  const member = db.members.find(m => m.id === id);
  if (!member) throw new Error('العضو غير موجود');
  member.totalPaid += Number(amount);
  _save(db);
  return member;
}

function setMemberPresence(id, isPresent) {
  const db = _load();
  const member = db.members.find(m => m.id === id);
  if (!member) throw new Error('العضو غير موجود');
  member.isPresent = isPresent;
  _save(db);
  return member;
}

function deleteMember(id) {
  const db = _load();
  db.members = db.members.filter(m => m.id !== id);
  _save(db);
}

// ── Expenses ───────────────────────────────────────────────────────────────

function getExpenses() {
  return _load().expenses;
}

function addExpense(description, amount, type) {
  const db = _load();
  const expense = {
    id: crypto.randomUUID(),
    description: description.trim(),
    amount: Number(amount),
    type,                               // 'rent' | 'misc'
    date: new Date().toISOString(),
  };
  db.expenses.push(expense);
  _save(db);
  return expense;
}

function deleteExpense(id) {
  const db = _load();
  db.expenses = db.expenses.filter(e => e.id !== id);
  _save(db);
}

// ── Notifications ──────────────────────────────────────────────────────────

function getNotifications() {
  return _load().notifications;
}

function addNotification(message) {
  const db = _load();
  const notification = {
    id: crypto.randomUUID(),
    message,
    timestamp: new Date().toISOString(),
    read: false,
  };
  db.notifications.unshift(notification);
  // Keep only the last 50 notifications
  db.notifications = db.notifications.slice(0, 50);
  _save(db);
  return notification;
}

function markAllNotificationsRead() {
  const db = _load();
  db.notifications.forEach(n => (n.read = true));
  _save(db);
}

function clearNotifications() {
  const db = _load();
  db.notifications = [];
  _save(db);
}

// ── Summary calculations ───────────────────────────────────────────────────

/**
 * Returns the core financial summary.
 *
 * totalCollected  = Σ member.totalPaid
 * totalRent       = Σ expenses where type === 'rent'
 * totalMisc       = Σ expenses where type === 'misc'
 * totalExpenses   = totalRent + totalMisc
 * balance         = totalCollected − totalExpenses
 */
function getSummary() {
  const db = _load();

  const totalCollected = db.members.reduce((sum, m) => sum + m.totalPaid, 0);

  const totalRent = db.expenses
    .filter(e => e.type === 'rent')
    .reduce((sum, e) => sum + e.amount, 0);

  const totalMisc = db.expenses
    .filter(e => e.type === 'misc')
    .reduce((sum, e) => sum + e.amount, 0);

  const totalExpenses = totalRent + totalMisc;
  const balance = totalCollected - totalExpenses;

  return { totalCollected, totalRent, totalMisc, totalExpenses, balance };
}

export {
  getMembers, addMember, updateMemberPayment, setMemberPresence, deleteMember,
  getExpenses, addExpense, deleteExpense,
  getNotifications, addNotification, markAllNotificationsRead, clearNotifications,
  getSummary,
};
