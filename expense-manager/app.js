/**
 * app.js — UI controller + BroadcastChannel notifications.
 *
 * BroadcastChannel lets every browser tab/window that has the app open
 * receive real-time alerts when a member's presence changes.
 */

import * as DB from './db.js';

// ── BroadcastChannel setup ─────────────────────────────────────────────────

const channel = new BroadcastChannel('istiraha_broadcast');

channel.onmessage = (event) => {
  const { type, payload } = event.data;
  if (type === 'MEMBER_ARRIVED') {
    showToast(`🎉 ${payload.name} وصل إلى الاستراحة!`, 'info');
    render();
  } else if (type === 'MEMBER_LEFT') {
    showToast(`👋 ${payload.name} غادر الاستراحة`, 'warning');
    render();
  } else if (type === 'DATA_UPDATED') {
    render();
  }
};

function broadcast(type, payload) {
  channel.postMessage({ type, payload });
}

// ── Toast notifications ────────────────────────────────────────────────────

function showToast(message, kind = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast--${kind}`;
  toast.textContent = message;
  container.appendChild(toast);

  // Trigger animation
  requestAnimationFrame(() => toast.classList.add('toast--visible'));

  setTimeout(() => {
    toast.classList.remove('toast--visible');
    toast.addEventListener('transitionend', () => toast.remove());
  }, 4000);
}

// ── Formatting helpers ────────────────────────────────────────────────────

function fmt(amount) {
  return amount.toLocaleString('ar-SA', { minimumFractionDigits: 0 }) + ' ريال';
}

function fmtDate(iso) {
  return new Date(iso).toLocaleDateString('ar-SA', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

// ── Render functions ───────────────────────────────────────────────────────

function renderSummary() {
  const { totalCollected, totalRent, totalMisc, totalExpenses, balance } = DB.getSummary();

  document.getElementById('stat-collected').textContent = fmt(totalCollected);
  document.getElementById('stat-rent').textContent = fmt(totalRent);
  document.getElementById('stat-misc').textContent = fmt(totalMisc);
  document.getElementById('stat-expenses').textContent = fmt(totalExpenses);

  const balanceEl = document.getElementById('stat-balance');
  balanceEl.textContent = fmt(balance);
  balanceEl.parentElement.classList.toggle('card--positive', balance >= 0);
  balanceEl.parentElement.classList.toggle('card--negative', balance < 0);
}

function renderMembers() {
  const members = DB.getMembers();
  const tbody = document.getElementById('members-tbody');

  if (members.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" class="empty-row">لا يوجد أعضاء بعد</td></tr>`;
    return;
  }

  tbody.innerHTML = members.map(m => `
    <tr class="${m.isPresent ? 'row--present' : ''}">
      <td class="member-name">
        <span class="presence-dot ${m.isPresent ? 'presence-dot--on' : ''}"></span>
        ${escHtml(m.name)}
      </td>
      <td class="amount-cell">${fmt(m.totalPaid)}</td>
      <td>
        <span class="badge ${m.isPresent ? 'badge--present' : 'badge--absent'}">
          ${m.isPresent ? 'موجود' : 'غائب'}
        </span>
      </td>
      <td class="actions-cell">
        <button class="btn btn--sm btn--pay" data-id="${m.id}" title="إضافة دفع">
          + قطة
        </button>
        <button class="btn btn--sm btn--toggle ${m.isPresent ? 'btn--leave' : 'btn--arrive'}"
                data-id="${m.id}" data-present="${m.isPresent}" data-name="${escHtml(m.name)}">
          ${m.isPresent ? 'مغادرة' : 'وصول'}
        </button>
        <button class="btn btn--sm btn--danger btn--delete-member" data-id="${m.id}" title="حذف">
          ✕
        </button>
      </td>
    </tr>
  `).join('');
}

function renderExpenses() {
  const expenses = DB.getExpenses();
  const tbody = document.getElementById('expenses-tbody');

  if (expenses.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" class="empty-row">لا توجد مصاريف مسجلة</td></tr>`;
    return;
  }

  tbody.innerHTML = expenses.map(e => `
    <tr>
      <td>${escHtml(e.description)}</td>
      <td class="amount-cell">${fmt(e.amount)}</td>
      <td><span class="badge ${e.type === 'rent' ? 'badge--rent' : 'badge--misc'}">
        ${e.type === 'rent' ? 'إيجار' : 'مصاريف جانبية'}
      </span></td>
      <td>${fmtDate(e.date)}</td>
      <td class="actions-cell">
        <button class="btn btn--sm btn--danger btn--delete-expense" data-id="${e.id}">✕</button>
      </td>
    </tr>
  `).join('');
}

function renderNotifications() {
  const notifications = DB.getNotifications();
  const list = document.getElementById('notifications-list');
  const badge = document.getElementById('notif-badge');
  const unread = notifications.filter(n => !n.read).length;

  badge.textContent = unread > 0 ? unread : '';
  badge.style.display = unread > 0 ? 'inline-flex' : 'none';

  if (notifications.length === 0) {
    list.innerHTML = `<li class="empty-row">لا توجد تنبيهات</li>`;
    return;
  }

  list.innerHTML = notifications.map(n => `
    <li class="notif-item ${n.read ? '' : 'notif-item--unread'}">
      <span class="notif-msg">${escHtml(n.message)}</span>
      <span class="notif-time">${fmtDate(n.timestamp)}</span>
    </li>
  `).join('');
}

function render() {
  renderSummary();
  renderMembers();
  renderExpenses();
  renderNotifications();
}

// ── Escape HTML ────────────────────────────────────────────────────────────

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── Event handlers ─────────────────────────────────────────────────────────

function handleAddMember(e) {
  e.preventDefault();
  const input = document.getElementById('new-member-name');
  const name = input.value.trim();
  if (!name) return;
  DB.addMember(name);
  input.value = '';
  broadcast('DATA_UPDATED', {});
  render();
  showToast(`تم إضافة العضو "${name}" بنجاح`, 'success');
}

function handleAddExpense(e) {
  e.preventDefault();
  const desc = document.getElementById('expense-desc').value.trim();
  const amount = parseFloat(document.getElementById('expense-amount').value);
  const type = document.getElementById('expense-type').value;

  if (!desc || isNaN(amount) || amount <= 0) {
    showToast('يرجى تعبئة جميع حقول المصروف بشكل صحيح', 'error');
    return;
  }

  DB.addExpense(desc, amount, type);
  document.getElementById('expense-desc').value = '';
  document.getElementById('expense-amount').value = '';
  broadcast('DATA_UPDATED', {});
  render();
  showToast('تم تسجيل المصروف بنجاح', 'success');
}

function handleMembersTableClick(e) {
  const btn = e.target.closest('button');
  if (!btn) return;
  const id = btn.dataset.id;

  if (btn.classList.contains('btn--pay')) {
    const amountStr = prompt('أدخل مبلغ القطة المدفوعة (ريال):');
    if (amountStr === null) return;
    const amount = parseFloat(amountStr);
    if (isNaN(amount) || amount <= 0) {
      showToast('مبلغ غير صحيح', 'error');
      return;
    }
    DB.updateMemberPayment(id, amount);
    broadcast('DATA_UPDATED', {});
    render();
    showToast(`تم إضافة ${fmt(amount)} للعضو`, 'success');
  }

  if (btn.classList.contains('btn--toggle')) {
    const isPresent = btn.dataset.present === 'true';
    const name = btn.dataset.name;
    const newPresence = !isPresent;
    DB.setMemberPresence(id, newPresence);

    if (newPresence) {
      const msg = `${name} وصل إلى الاستراحة`;
      DB.addNotification(msg);
      broadcast('MEMBER_ARRIVED', { name });
      showToast(`🎉 ${msg}`, 'success');
    } else {
      const msg = `${name} غادر الاستراحة`;
      DB.addNotification(msg);
      broadcast('MEMBER_LEFT', { name });
      showToast(`👋 ${msg}`, 'warning');
    }
    render();
  }

  if (btn.classList.contains('btn--delete-member')) {
    if (!confirm('هل أنت متأكد من حذف هذا العضو؟')) return;
    DB.deleteMember(id);
    broadcast('DATA_UPDATED', {});
    render();
  }
}

function handleExpensesTableClick(e) {
  const btn = e.target.closest('button');
  if (!btn || !btn.classList.contains('btn--delete-expense')) return;
  if (!confirm('هل تريد حذف هذا المصروف؟')) return;
  DB.deleteExpense(btn.dataset.id);
  broadcast('DATA_UPDATED', {});
  render();
}

function handleMarkRead() {
  DB.markAllNotificationsRead();
  renderNotifications();
}

function handleClearNotifications() {
  if (!confirm('مسح جميع التنبيهات؟')) return;
  DB.clearNotifications();
  renderNotifications();
}

// ── Tab switching ──────────────────────────────────────────────────────────

function initTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('tab-btn--active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('tab-panel--active'));
      btn.classList.add('tab-btn--active');
      document.getElementById(btn.dataset.tab).classList.add('tab-panel--active');

      if (btn.dataset.tab === 'tab-notifications') {
        DB.markAllNotificationsRead();
        renderNotifications();
      }
    });
  });
}

// ── Init ───────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  initTabs();

  document.getElementById('add-member-form').addEventListener('submit', handleAddMember);
  document.getElementById('add-expense-form').addEventListener('submit', handleAddExpense);
  document.getElementById('members-tbody').addEventListener('click', handleMembersTableClick);
  document.getElementById('expenses-tbody').addEventListener('click', handleExpensesTableClick);
  document.getElementById('btn-mark-read').addEventListener('click', handleMarkRead);
  document.getElementById('btn-clear-notif').addEventListener('click', handleClearNotifications);

  render();
});
