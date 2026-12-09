import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, deleteUser, signOut, setPersistence, browserLocalPersistence, inMemoryPersistence } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js';
import { getFirestore, collection, doc, getDoc, getDocs, onSnapshot, addDoc, setDoc, updateDoc, deleteDoc, runTransaction, serverTimestamp, Timestamp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { renderDailyAccomplishments } from './daily-accomplishments.js';
import { defaultTicketFormOptions, normalizeTicketFormOptions, requiredTicketWorkTypes } from './ticket-form-options.js';
import { openTicketEmailDraft, requestTicketNotification, ticketNotificationEndpoint } from './ticket-notifications.js';

const firebaseConfig = { apiKey: 'AIzaSyDsrrGpCIkb1Irq_G49oS-DVJ0NU1uIbps', authDomain: 'itmanagesys-99831.firebaseapp.com', projectId: 'itmanagesys-99831', storageBucket: 'itmanagesys-99831.firebasestorage.app', messagingSenderId: '1035447164877', appId: '1:1035447164877:web:2b4f7305a33367d2bcae84' };
const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);
const accountCreationApp = initializeApp(firebaseConfig, 'account-creation');
const accountCreationAuth = getAuth(accountCreationApp);

const pages = {
  'work-log': { label: 'Work Log', icon: '<svg viewBox="0 0 24 24"><path d="m3.5 10 8.5-7 8.5 7v10a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z"/><path d="M9 21v-7h6v7"/></svg>', permission: 'dashboard' },
  tasks: { label: 'Tasks', icon: '<svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1.5 1.5L7 5m-4 7 1.5 1.5L7 11m-4 7 1.5 1.5L7 17"/></svg>', permission: 'tasks', nav: false },
  tickets: { label: 'Tickets', icon: '<svg viewBox="0 0 24 24"><path d="M4 5h16v4a3 3 0 0 0 0 6v4H4v-4a3 3 0 0 0 0-6z"/><path d="M13 8v2m0 4v2"/></svg>', permission: 'ticket' },
  cctv: { label: 'Surveillance', icon: '<svg viewBox="0 0 24 24"><path d="M3 8h12l5 4-5 4H3z"/><path d="M8 16v4m-3 0h6M17 8l2-3"/></svg>', permission: 'cctv' },
  internet: { label: 'Internet', icon: '<svg viewBox="0 0 24 24"><path d="M3 9a13 13 0 0 1 18 0M6.5 12.5a8 8 0 0 1 11 0M10 16a3 3 0 0 1 4 0"/><circle cx="12" cy="19" r="1"/></svg>', permission: 'internet' },
  voucher: { label: 'Voucher', icon: '<svg viewBox="0 0 24 24"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6m-6 4h6m-6 4h3"/></svg>', permission: 'voucher' },
  accounts: { label: 'Accounts', icon: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0m1-14a3.5 3.5 0 0 1 0 6.8M18 14a5.5 5.5 0 0 1 3.5 5.1"/></svg>', permission: 'accounts' },
  telephone: { label: 'Telephone', icon: '<svg viewBox="0 0 24 24"><path d="M6.5 3.5 10 8l-2 2a14 14 0 0 0 6 6l2-2 4.5 3.5-1.5 3A2 2 0 0 1 17 21C9.3 20.2 3.8 14.7 3 7a2 2 0 0 1 1.5-2z"/></svg>', permission: 'telephone' },
  inventory: { label: 'Inventory', icon: '<svg viewBox="0 0 24 24"><path d="m12 3 9 4.5v9L12 21l-9-4.5v-9z"/><path d="m3.5 7.7 8.5 4.5 8.5-4.5M12 12.2V21m-4.5-15 9 4.5"/></svg>', permission: 'inventory' },
  settings: { label: 'Settings', icon: '<svg viewBox="0 0 24 24"><path d="M4 7h9m4 0h3M4 17h3m4 0h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>', permission: 'settings' }
};
const actions = ['view', 'add', 'edit', 'delete'];
const itStaffFullAccessPages = ['tasks', 'ticket', 'voucher'];
const itStaffViewOnlyPages = ['cctv', 'internet', 'accounts', 'telephone'];
const dataCollections = ['cctv', 'cctvCameras', 'footageReviews', 'tasks', 'internet', 'wirelessAccessPoints', 'vouchers', 'accounts', 'telephoneSwitch', 'ipPhones', 'telephoneDevices', 'inventory', 'tickets', 'dailyAccomplishments'];
const schemas = {
  cctv: { title: 'CCTV Registry', collection: 'cctv', fields: [{ key: 'department', label: 'Department', required: true }, { key: 'deviceType', label: 'Device type', type: 'select', options: ['NVR', 'DVR', 'XVR'], required: true }, { key: 'user', label: 'User', required: true }, { key: 'password', label: 'Password', secret: true, required: true }, { key: 'tcpIp', label: 'TCP/IP', required: true }, { key: 'serialNumber', label: 'Serial number' }, { key: 'numberOfCctv', label: 'No. of CCTV', type: 'number', computed: true }] },
  cctvCameras: { title: 'CCTV cameras', subtitle: 'Camera information connected to this CCTV server.', collection: 'cctvCameras', fields: [{ key: 'type', label: 'Type', required: true }, { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'], required: true }, { key: 'cameraIp', label: 'Camera IP', required: true }, { key: 'password', label: 'Password', secret: true }, { key: 'port', label: 'Port', required: true }, { key: 'name', label: 'Camera name' }, { key: 'location', label: 'Location' }] },
  tickets: { title: 'IT service requests', collection: 'tickets', fields: [{ key: 'ticketNumber', label: 'Ticket number' }, { key: 'ticketDate', label: 'Ticket date key' }, { key: 'sequence', label: 'Sequence' }, { key: 'sequenceCode', label: 'Sequence code' }, { key: 'firstName', label: 'First name' }, { key: 'lastName', label: 'Last name' }, { key: 'email', label: 'Email' }, { key: 'contactNumber', label: 'Contact number' }, { key: 'department', label: 'Department' }, { key: 'workType', label: 'Work type' }, { key: 'priority', label: 'Priority' }, { key: 'dateNeeded', label: 'Date needed' }, { key: 'description', label: 'Description' }, { key: 'requestDate', label: 'Request date' }, { key: 'status', label: 'Status' }, { key: 'statusUpdatedAt', label: 'Status updated at' }, { key: 'createdAt', label: 'Created at' }, { key: 'updatedAt', label: 'Updated at' }] },
  tasks: { title: 'Tasks', subtitle: 'Plan upcoming work and track deadlines. Record completed work in the Work Log.', collection: 'tasks', fields: [{ key: 'title', label: 'Task', required: true }, { key: 'description', label: 'Description / notes', type: 'textarea', wide: true }, { key: 'deadline', label: 'Deadline', type: 'date', required: true }, { key: 'priority', label: 'Priority', type: 'select', options: ['Low', 'Normal', 'High', 'Urgent'], required: true }, { key: 'category', label: 'Category' }, { key: 'assignee', label: 'Assigned to' }, { key: 'createdDate', label: 'Created date', type: 'date', computed: true }, { key: 'status', label: 'Status', type: 'select', options: ['To Do', 'In Progress', 'Completed'], defaultValue: 'To Do', required: true }] },
  accounts: { title: 'Company accounts', subtitle: 'Internal service and platform credentials, stored separately from webapp users.', collection: 'accounts', fields: [{ key: 'account', label: 'Account', required: true }, { key: 'username', label: 'Email / username', required: true }, { key: 'password', label: 'Password', secret: true, required: true }] },
  telephoneSwitch: { title: 'Local phone switch', collection: 'telephoneSwitch', fields: [{ key: 'port', label: 'Port', required: true }, { key: 'extension', label: 'Extension', required: true }, { key: 'room', label: 'Room / designation', required: true }] },
  ipPhones: { title: 'IP phones', collection: 'ipPhones', fields: [{ key: 'extension', label: 'Extension', required: true }, { key: 'displayName', label: 'Display name', required: true }, { key: 'localIp', label: 'Local IP' }, { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive', 'Offline', 'Maintenance'], required: true }] },
  telephoneDevices: { title: 'Telephone devices', collection: 'telephoneDevices', fields: [{ key: 'gatewayIp', label: 'Gateway IP', required: true }, { key: 'device', label: 'Device', required: true }, { key: 'username', label: 'Username' }, { key: 'password', label: 'Password', secret: true }] },
  inventory: { title: 'Inventory item', subtitle: 'Track equipment and supplies without losing the history of changes.', collection: 'inventory', fields: [{ key: 'item', label: 'Item', required: true }, { key: 'category', label: 'Category' }, { key: 'quantity', label: 'Quantity', type: 'number', required: true }, { key: 'minimumStock', label: 'Low-stock threshold', type: 'number', required: true }, { key: 'location', label: 'Location' }, { key: 'notes', label: 'Notes', type: 'textarea', wide: true }] },
  internet: { title: 'Internet connections', subtitle: 'Router, ISP, and local network access records.', collection: 'internet', fields: [{ key: 'location', label: 'Department / location', required: true }, { key: 'ssid', label: 'SSID', required: true }, { key: 'wifiPassword', label: 'Wi-Fi password', secret: true }, { key: 'device', label: 'Device / router' }, { key: 'username', label: 'Username' }, { key: 'password', label: 'Admin password', secret: true }, { key: 'isp', label: 'ISP' }] },
  wirelessAccessPoints: { title: 'Wireless access point', collection: 'wirelessAccessPoints', fields: [{ key: 'ssid', label: 'SSID', required: true }, { key: 'password', label: 'Password', secret: true }] },
  footageReviews: { title: 'Footage Review', collection: 'footageReviews', fields: [{ key: 'ticketNumber', label: 'Ticket number', required: true }, { key: 'requestDate', label: 'Date of request', type: 'date', required: true }, { key: 'dateCreated', label: 'Date completed', type: 'date', required: true }, { key: 'department', label: 'Department', required: true }, { key: 'requestor', label: 'Requestor', required: true }, { key: 'workType', label: 'Work type', type: 'select', options: ['CCTV Copy Request', 'CCTV Review Request'], required: true }, { key: 'dateNeeded', label: 'Date needed', type: 'date', required: true }, { key: 'description', label: 'Request details', type: 'textarea', wide: true, required: true }, { key: 'status', label: 'Review status', type: 'select', options: ['Pending', 'In Progress', 'Completed'], required: true }] },
  vouchers: { title: 'Internet Voucher Requests History', subtitle: 'Track requested voucher codes, limits, and expiration dates.', collection: 'vouchers', fields: [{ key: 'requestDate', label: 'Date of request', type: 'date', required: true }, { key: 'dateCreated', label: 'Date created', type: 'date', required: true }, { key: 'department', label: 'Department', required: true }, { key: 'code', label: 'Code', required: true }, { key: 'expiration', label: 'Expiration', type: 'date', required: true }, { key: 'type', label: 'Type', required: true }, { key: 'dataLimit', label: 'Data Limit', required: true }, { key: 'numberOfVouchers', label: 'No. of vouchers', type: 'number', required: true, min: 1 }, { key: 'downloadLimit', label: 'Download limit' }, { key: 'uploadLimit', label: 'Upload limit' }, { key: 'status', label: 'Status', type: 'status' }] }
};
let currentUser = null;
let currentProfile = null;
let currentPage = 'work-log';
let workLogSection = 'reports';
let currentRecords = [];
let currentSchema = null;
let unsubscribeTickets = null;
let ticketScrollbarResizeObserver = null;
let ticketRenderGeneration = 0;
let revealSecrets = new Set();
let currentCctvServerId = null;
let cctvCountsCache = null;
let currentInternetTab = 'connections';
let currentTelephoneTab = 'telephoneSwitch';
let ticketFormOptions = defaultTicketFormOptions;
const tableSortState = new Map();
const profileCacheKey = 'it-management-profile';
const loaderStartedAt = Date.now();
function hidePageLoader() { const loader = $('#page-loader'); if (!loader) return; const remaining = Math.max(0, 250 - (Date.now() - loaderStartedAt)); setTimeout(() => loader.classList.add('hidden'), remaining); }

const $ = (selector) => document.querySelector(selector);
const appearanceOptions = [
  { id: 'corporate', name: 'Corporate', description: 'A clean white workspace with a blue sidebar.' },
  { id: 'galaxy', name: 'Galaxy', description: 'Deep navy with vivid blue and purple accents.' },
  { id: 'night', name: 'Night mode', description: 'A comfortable dark theme for low-light environments.' },
  { id: 'monochrome', name: 'Monochrome', description: 'A calm black, white, and soft gray workspace.' }
];
let currentAppearance = 'corporate';
let appearanceActive = false;
function applyAppearance(appearance) {
  if (!appearanceOptions.some((option) => option.id === appearance)) return;
  currentAppearance = appearance;
  if (appearanceActive) document.body.dataset.appearance = appearance;
  else delete document.body.dataset.appearance;
  $('#app-shell').dataset.appearance = appearance;
}
async function saveAppearancePreference(appearance) {
  if (!currentUser) {
    toast('Sign in before saving a personal theme preference.', true);
    return false;
  }
  try {
    await updateDoc(doc(db, 'users', currentUser.uid), { appearance });
    currentProfile = { ...currentProfile, appearance };
    try {
      localStorage.setItem(profileCacheKey, JSON.stringify({ uid: currentUser.uid, profile: currentProfile, savedAt: Date.now() }));
    } catch (error) {
      console.error('Unable to cache the account appearance preference locally.', error);
    }
    return true;
  } catch (error) {
    console.error('Unable to save this user’s appearance preference.', error);
    toast(`Your theme could not be saved to your account. ${friendlyError(error)}`, true);
    return false;
  }
}
applyAppearance(currentAppearance);
const modalObserver = new MutationObserver(() => {
  const form = document.querySelector('#user-form');
  if (!form || form.dataset.rolePermissionsBound === 'true') return;
  const permissionsSection = form.querySelector('.custom-permissions');
  const matrix = permissionsSection?.querySelector('.permission-grid');
  const roleSelect = form.querySelector('[name="role"]');
  if (!permissionsSection || !matrix || !roleSelect) return;
  const option = document.createElement('label');
  option.className = 'full-access-option';
  option.innerHTML = '<input id="full-access" type="checkbox"> Full Access';
  matrix.before(option);
  const full = form.querySelector('#full-access');
  const boxes = () => [...form.querySelectorAll('[data-page-permission]')];
  const syncRole = (role, resetCustom = false) => {
    if (role === 'Administrator' || role === 'IT Staff' || resetCustom) {
      const permissions = permissionsForRole(role);
      boxes().forEach((box) => {
        box.checked = permissions[box.dataset.pagePermission]?.[box.dataset.action] === true;
      });
    }
    const locked = role === 'Administrator' || role === 'IT Staff';
    permissionsSection.classList.toggle('hidden', role !== 'Custom');
    boxes().forEach((box) => { box.disabled = locked; });
    full.checked = role === 'Administrator' || (boxes().length > 0 && boxes().every((box) => box.checked));
    full.disabled = locked;
  };
  let previousRole = roleSelect.value;
  syncRole(previousRole);
  roleSelect.addEventListener('change', () => {
    const resetCustom = roleSelect.value === 'Custom' && previousRole !== 'Custom';
    syncRole(roleSelect.value, resetCustom);
    previousRole = roleSelect.value;
  });
  full.addEventListener('change', () => {
    if (roleSelect.value !== 'Custom') return;
    boxes().forEach((box) => { box.checked = full.checked; });
  });
  boxes().forEach((box) => box.addEventListener('change', () => {
    if (roleSelect.value === 'Custom') full.checked = boxes().every((item) => item.checked);
  }));
  form.dataset.rolePermissionsBound = 'true';
});
modalObserver.observe(document.body, { childList: true, subtree: true });
const escapeHtml = (value = '') => String(value).replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
const can = (page, action) => currentProfile?.status === 'active' && (
  currentProfile.role === 'Administrator'
  || (currentProfile.role === 'IT Staff'
    ? (page === 'dashboard' && (action === 'view' || action === 'add'))
      || itStaffFullAccessPages.includes(page)
      || (itStaffViewOnlyPages.includes(page) && action === 'view')
    : currentProfile.permissions?.[page]?.[action] === true)
);
const formatDate = (value) => value?.toDate ? value.toDate().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Not recorded';
const toast = (message, error = false) => { const node = document.createElement('div'); node.className = `toast${error ? ' error' : ''}`; node.textContent = message; $('#toast-region').append(node); setTimeout(() => node.remove(), 3600); };
const friendlyError = (error) => error?.code === 'permission-denied' ? "You don't have permission to do that." : error?.message || 'Something went wrong. Please try again.';
function updateBackupControls() { const backupButton = $('#export-workbook'); if (backupButton) backupButton.textContent = 'Save Backup'; const importButton = document.querySelector('label[for="import-workbook"]'); if (importButton) importButton.childNodes[0].textContent = 'Upload Data'; const importInput = $('#import-workbook'); if (importInput) importInput.accept = '.json,application/json'; }
async function addAuditLog(action, collectionName, recordId = '', details = '') {
  try {
    await addDoc(collection(db, 'auditLogs'), {
      action,
      collection: collectionName,
      recordId,
      details,
      userId: currentUser?.uid || '',
      userEmail: currentUser?.email || '',
      userName: currentProfile?.displayName || currentUser?.email || 'Unknown user',
      userRole: currentProfile?.role || '',
      createdAt: serverTimestamp()
    });
  } catch (error) {
    console.error('Unable to write the audit log entry.', error);
  }
}
function auditTimestamp(log) {
  if (log.createdAt?.toMillis) return log.createdAt.toMillis();
  const parsed = Date.parse(log.createdAt || '');
  return Number.isNaN(parsed) ? 0 : parsed;
}
function auditAreaLabel(collectionName) {
  if (collectionName === 'users') return 'User Management';
  if (collectionName === 'accounts') return 'Company Accounts';
  if (collectionName === 'dailyAccomplishments') return 'Work Log';
  if (collectionName === 'ticketSettings') return 'Ticket Form Settings';
  if (collectionName === 'all') return 'All Data';
  return schemas[collectionName]?.title || collectionName || 'Other';
}
function auditActionLabel(action) {
  return ({ create: 'Created', update: 'Updated', delete: 'Deleted', export: 'Exported', import: 'Imported' })[action] || action || 'Activity';
}
function auditActorId(log) {
  return String(log.userId || log.userEmail || log.userName || 'unknown');
}
function auditRecordLabel(collectionName, details) {
  return String(details || '').trim() || '—';
}
function auditDetailsForRecord(schema, data) {
  const labelKeys = ['account', 'department', 'title', 'ticketNumber', 'item', 'ssid', 'extension', 'port', 'location', 'device', 'gatewayIp', 'requestor', 'displayName'];
  const labelKey = labelKeys.find((key) => data[key] && String(data[key]).trim());
  return labelKey ? `${schema.title}: ${String(data[labelKey]).trim()}` : schema.title;
}
function auditDate(log) {
  const date = log.createdAt?.toDate ? log.createdAt.toDate() : new Date(log.createdAt || '');
  return Number.isNaN(date.valueOf()) ? 'Not recorded' : date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}
function renderAuditRows(logs) {
  return logs.length
    ? logs.map((log) => `<tr><td>${escapeHtml(auditDate(log))}</td><td><strong>${escapeHtml(log.userName || log.userEmail || 'Unknown user')}</strong>${log.userEmail && log.userName !== log.userEmail ? `<br><span class="muted">${escapeHtml(log.userEmail)}</span>` : ''}</td><td><span class="badge gray">${escapeHtml(auditActionLabel(log.action))}</span></td><td>${escapeHtml(auditAreaLabel(log.collection))}</td><td>${escapeHtml(auditRecordLabel(log.collection, log.details))}${log.recordId ? `<br><span class="muted">ID: ${escapeHtml(log.recordId)}</span>` : ''}</td></tr>`).join('')
    : '<tr><td colspan="5"><div class="empty-state"><strong>No matching activity</strong><span>Try changing or clearing the activity filters.</span></div></td></tr>';
}
function renderRecentActivity(logs) {
  const sortedLogs = [...logs].sort((first, second) => auditTimestamp(second) - auditTimestamp(first)).slice(0, 100);
  const actors = [...new Map(sortedLogs.map((log) => [auditActorId(log), {
    id: auditActorId(log),
    label: log.userName || log.userEmail || 'Unknown user'
  }])).values()].sort((first, second) => first.label.localeCompare(second.label));
  const areas = [...new Set(sortedLogs.map((log) => log.collection).filter(Boolean))]
    .sort((first, second) => auditAreaLabel(first).localeCompare(auditAreaLabel(second)));
  const actionsFound = [...new Set(sortedLogs.map((log) => log.action).filter(Boolean))]
    .sort((first, second) => auditActionLabel(first).localeCompare(auditActionLabel(second)));
  return `<section class="panel section-gap recent-activity"><div class="panel-title"><div><h3>Recent activity</h3><span>Latest ${sortedLogs.length} recorded events</span></div></div><div class="audit-filters"><label>Account<select id="audit-account"><option value="">All accounts</option>${actors.map((actor) => `<option value="${escapeHtml(actor.id)}">${escapeHtml(actor.label)}</option>`).join('')}</select></label><label>Area<select id="audit-area"><option value="">All areas</option>${areas.map((area) => `<option value="${escapeHtml(area)}">${escapeHtml(auditAreaLabel(area))}</option>`).join('')}</select></label><label>Action<select id="audit-action"><option value="">All actions</option>${actionsFound.map((action) => `<option value="${escapeHtml(action)}">${escapeHtml(auditActionLabel(action))}</option>`).join('')}</select></label><label class="audit-search">Search<input id="audit-search" type="search" placeholder="Search account or details"></label><span id="audit-result-count" class="muted" aria-live="polite"></span></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Time</th><th>Account</th><th>Action</th><th>Area</th><th>Record / details</th></tr></thead><tbody id="audit-rows">${renderAuditRows(sortedLogs)}</tbody></table></div></section>`;
}
function bindRecentActivity(logs) {
  const root = $('.recent-activity');
  if (!root) return;
  const render = () => {
    const account = $('#audit-account').value;
    const area = $('#audit-area').value;
    const action = $('#audit-action').value;
    const search = $('#audit-search').value.trim().toLocaleLowerCase();
    const matching = logs.filter((log) => {
      if (account && auditActorId(log) !== account) return false;
      if (area && log.collection !== area) return false;
      if (action && log.action !== action) return false;
      if (!search) return true;
      return [log.userName, log.userEmail, log.action, auditAreaLabel(log.collection), log.details, log.recordId]
        .some((value) => String(value || '').toLocaleLowerCase().includes(search));
    });
    $('#audit-rows').innerHTML = renderAuditRows(matching);
    $('#audit-result-count').textContent = `${matching.length} event${matching.length === 1 ? '' : 's'}`;
  };
  root.querySelectorAll('#audit-account, #audit-area, #audit-action').forEach((select) => select.addEventListener('change', render));
  $('#audit-search').addEventListener('input', render);
  render();
}
function downloadBlob(blob, fileName) { const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = fileName; link.style.display = 'none'; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(link.href), 1000); }
function excelSafeValue(value) { return value?.toDate ? value.toDate().toISOString() : value; }
function exportCategory(schema, records) {
  if (!window.XLSX) return toast('Excel export is unavailable. Check your connection and try again.', true);
  const rows = records.map((record) => Object.fromEntries([['ID', record.id], ...schema.fields.map((field) => [field.label, excelSafeValue(record[field.key])])].filter(([, value]) => value !== undefined)));
  const worksheet = window.XLSX.utils.json_to_sheet(rows.length ? rows : [{ Information: 'No records found' }]);
  const workbook = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(workbook, worksheet, schema.title.slice(0, 31));
  window.XLSX.writeFile(workbook, `${schema.collection}-${new Date().toISOString().slice(0, 10)}.xlsx`);
  addAuditLog('export', schema.collection, '', `Excel export: ${records.length} records`);
  toast(`${schema.title} Excel file downloaded.`);
}
function exportButton(schema) { return `<button class="button secondary small export-category" type="button" title="Export ${escapeHtml(schema.title)} to Excel" aria-label="Export ${escapeHtml(schema.title)} to Excel"><span class="export-icon" aria-hidden="true">⇩</span> Export Excel</button>`; }
function appendExcelExport(container, schema, records) { const footer = document.createElement('div'); footer.className = 'excel-export-footer'; footer.innerHTML = exportButton(schema); footer.querySelector('.export-category').addEventListener('click', () => exportCategory(schema, records)); container.append(footer); }

function renderNav() {
  $('#main-nav').innerHTML = `${Object.entries(pages).filter(([, page]) => page.nav !== false && can(page.permission, 'view')).map(([key, page]) => `<a class="nav-item ${currentPage === key || (['cctv-cameras', 'cctv-footage-review'].includes(currentPage) && key === 'cctv') ? 'active' : ''}" href="#${key}" data-page="${key}" title="${page.label}" aria-label="${page.label}"><span class="nav-icon" aria-hidden="true">${page.icon}</span><span class="nav-label">${page.label}</span></a>`).join('')}<a class="nav-item ${currentPage === 'appearance' ? 'active' : ''}" href="#appearance" data-page="appearance" title="Appearance" aria-label="Appearance"><span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg></span><span class="nav-label">Appearance</span></a>`;
}
function setPageChrome() { const page = pages[currentPage]; $('#page-kicker').textContent = ['cctv-cameras', 'cctv-footage-review'].includes(currentPage) ? 'SURVEILLANCE' : currentPage === 'appearance' ? 'PREFERENCES' : page?.label.toUpperCase() || 'IT MANAGEMENT'; $('#page-title').textContent = currentPage === 'work-log' ? 'Work Log' : currentPage === 'cctv-cameras' ? 'CCTV camera list' : currentPage === 'cctv-footage-review' ? 'Footage Review' : currentPage === 'appearance' ? 'Appearance' : page?.label || 'Not available'; renderNav(); }
const sidebar = $('#sidebar');
const menuButton = $('#menu-button');
const desktopSidebar = window.matchMedia('(min-width: 761px)');
function syncSidebarToggle() {
  if (!desktopSidebar.matches) sidebar.classList.remove('collapsed');
  const expanded = desktopSidebar.matches ? !sidebar.classList.contains('collapsed') : sidebar.classList.contains('open');
  menuButton.setAttribute('aria-expanded', String(expanded));
  menuButton.setAttribute('aria-label', expanded ? (desktopSidebar.matches ? 'Collapse sidebar' : 'Close menu') : (desktopSidebar.matches ? 'Expand sidebar' : 'Open menu'));
  menuButton.classList.toggle('is-collapsed', !expanded);
}
function openMobileMenu(open) { sidebar.classList.toggle('open', open); $('#sidebar-backdrop').classList.toggle('open', open); syncSidebarToggle(); }
syncSidebarToggle();
desktopSidebar.addEventListener('change', syncSidebarToggle);

async function loadProfile(user) {
  const snapshot = await getDoc(doc(db, 'users', user.uid));
  if (snapshot.exists()) {
    currentProfile = snapshot.data();
  } else {
    currentProfile = { displayName: user.email?.split('@')[0] || 'IT User', email: user.email || '', role: 'Custom', status: 'active', permissions: defaultPermissions(), createdAt: serverTimestamp() };
    await setDoc(doc(db, 'users', user.uid), currentProfile);
  }
  const savedAppearance = currentProfile.appearance;
  applyAppearance(appearanceOptions.some((option) => option.id === savedAppearance) ? savedAppearance : 'corporate');
  $('#user-name').textContent = currentProfile.displayName || 'IT User';
  $('#user-role').textContent = currentProfile.role || 'Custom';
  $('#user-avatar').alt = `${currentProfile.displayName || 'User'} profile`;
  localStorage.setItem(profileCacheKey, JSON.stringify({ uid: user.uid, profile: currentProfile, savedAt: Date.now() }));
}

async function initApp(user) {
  currentUser = user;
  let cachedProfile = null;
  try { const cached = JSON.parse(localStorage.getItem(profileCacheKey) || 'null'); if (cached?.uid === user.uid && Date.now() - cached.savedAt < 300000) cachedProfile = cached.profile; } catch { localStorage.removeItem(profileCacheKey); }
  if (cachedProfile) {
    currentProfile = cachedProfile;
    const savedAppearance = currentProfile.appearance;
    applyAppearance(appearanceOptions.some((option) => option.id === savedAppearance) ? savedAppearance : 'corporate');
  }
  const profileRequest = loadProfile(user);
  if (!cachedProfile) { try { await profileRequest; } catch (error) { toast(error?.code === 'permission-denied' ? 'Firestore rules are not published for this project. Publish firestore.rules, then sign in again.' : friendlyError(error), true); return; } } else profileRequest.catch(() => {});
  $('#login-screen').classList.add('hidden'); $('#app-shell').classList.remove('hidden');
  const hashPage = location.hash.slice(1) || 'work-log';
  const requestedPage = resolvePageHash(hashPage);
  const isCameraPage = requestedPage === 'cctv-cameras';
  const isFootageReviewPage = requestedPage === 'cctv-footage-review';
  const isAppearancePage = requestedPage === 'appearance';
  const requestedPageExists = Boolean(pages[requestedPage]) || isCameraPage || isFootageReviewPage || isAppearancePage;
  const requestedPageAllowed = requestedPageExists
    && (isAppearancePage || can(isCameraPage || isFootageReviewPage ? 'cctv' : pages[requestedPage].permission, 'view'));
  currentPage = requestedPageAllowed
    ? requestedPage
    : can('dashboard', 'view')
      ? 'work-log'
      : Object.keys(pages).find((key) => pages[key].nav !== false && can(pages[key].permission, 'view')) || 'work-log';
  if (workLogSection === 'tasks' && !can('tasks', 'view')) workLogSection = 'reports';
  if (location.hash !== `#${currentPage}`) history.replaceState(null, '', `${location.pathname}${location.search}#${currentPage}`);
  setPageChrome(); renderCurrentPage(); hidePageLoader();
  updateBackupControls();
}

$('#login-form').addEventListener('submit', async (event) => { event.preventDefault(); const button = event.submitter; button.disabled = true; $('#login-error').textContent = ''; try { await signInWithEmailAndPassword(auth, $('#login-email').value.trim(), $('#login-password').value); } catch (error) { $('#login-error').textContent = error.code === 'auth/invalid-credential' ? 'Email or password is incorrect.' : friendlyError(error); } finally { button.disabled = false; } });
const introDialog = $('#intro-dialog');
const introClose = $('#intro-close');
const introOutput = $('#intro-output');
const introMessage = 'good day! Welcome to the IT Management System. This webapp brings essential IT operations into one workspace: manage equipment and inventory, network access, CCTV, telephony, accounts, vouchers, and daily accomplishments. Authorized staff can search, update, and track records. Sign in to get started.';
let introTypingTimer;
function closeIntro() { clearInterval(introTypingTimer); introDialog.hidden = true; $('.login-cog').focus(); }
$('.login-cog').addEventListener('click', () => {
  clearInterval(introTypingTimer);
  introOutput.textContent = '';
  introDialog.hidden = false;
  introClose.focus();
  const characters = Array.from(introMessage);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { introOutput.textContent = introMessage; return; }
  let index = 0;
  introTypingTimer = setInterval(() => {
    introOutput.textContent += characters[index++];
    if (index >= characters.length) clearInterval(introTypingTimer);
  }, 24);
});
introClose.addEventListener('click', closeIntro);
introDialog.addEventListener('click', (event) => { if (event.target === introDialog) closeIntro(); });
introDialog.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') { event.preventDefault(); closeIntro(); }
  if (event.key === 'Tab') { event.preventDefault(); introClose.focus(); }
});
$('#logout-button').addEventListener('click', () => signOut(auth));
$('#user-menu').addEventListener('click', () => { const dropdown = $('#user-dropdown'); const open = dropdown.hidden; dropdown.hidden = !open; $('#user-menu').setAttribute('aria-expanded', String(open)); });
document.addEventListener('click', (event) => { if (!event.target.closest('.topbar-user-wrap')) { $('#user-dropdown').hidden = true; $('#user-menu').setAttribute('aria-expanded', 'false'); } });
menuButton.addEventListener('click', () => { if (desktopSidebar.matches) { sidebar.classList.toggle('collapsed'); syncSidebarToggle(); } else openMobileMenu(!sidebar.classList.contains('open')); });
$('#sidebar-backdrop').addEventListener('click', () => openMobileMenu(false));
$('#main-nav').addEventListener('click', (event) => { const link = event.target.closest('[data-page]'); if (link) { event.preventDefault(); location.hash = link.dataset.page; openMobileMenu(false); } });
function resolvePageHash(hashPage) {
  if (hashPage === 'tasks') {
    workLogSection = 'tasks';
    return 'work-log';
  }
  if (hashPage === 'dashboard') workLogSection = 'reports';
  return hashPage || 'work-log';
}
window.addEventListener('hashchange', async () => { const hashPage = location.hash.slice(1) || 'work-log'; const requested = resolvePageHash(hashPage); const isCameraPage = requested === 'cctv-cameras'; const isFootageReviewPage = requested === 'cctv-footage-review'; const isAppearancePage = requested === 'appearance'; if ((!pages[requested] && !isCameraPage && !isFootageReviewPage && !isAppearancePage) || (!isAppearancePage && !can(isCameraPage || isFootageReviewPage ? 'cctv' : pages[requested].permission, 'view'))) { toast("You don't have access to that page.", true); return; } if (workLogSection === 'tasks' && !can('tasks', 'view')) { workLogSection = 'reports'; toast("You don't have access to Tasks.", true); } currentPage = requested; if (requested !== 'tickets') stopTicketUpdates(); if (hashPage !== requested) history.replaceState(null, '', `${location.pathname}${location.search}#${requested}`); setPageChrome(); await renderCurrentPage(); updateBackupControls(); });

async function getRecords(schema) { try { const result = await getDocs(collection(db, schema.collection)); return result.docs.map((item) => ({ id: item.id, ...item.data() })).sort((first, second) => { const firstTime = first.updatedAt?.toMillis?.() || 0; const secondTime = second.updatedAt?.toMillis?.() || 0; return secondTime - firstTime; }); } catch (error) { if ((schema.collection === 'auditLogs' || schema.collection === 'vouchers') && error?.code === 'permission-denied') return []; throw error; } }
function stopTicketUpdates() {
  if (unsubscribeTickets) {
    unsubscribeTickets();
    unsubscribeTickets = null;
  }
  ticketScrollbarResizeObserver?.disconnect();
  ticketScrollbarResizeObserver = null;
}
async function getCctvCount(serverId) { if (!cctvCountsCache) cctvCountsCache = getRecords(schemas.cctvCameras).then((records) => records.reduce((counts, record) => { if (record.serverId) counts[record.serverId] = (counts[record.serverId] || 0) + 1; return counts; }, {})).catch((error) => { if (error?.code !== 'permission-denied') return {}; return getRecords(schemas.cctv).then((records) => records.reduce((counts, record) => { if (record.recordType === 'camera' && record.serverId) counts[record.serverId] = (counts[record.serverId] || 0) + 1; return counts; }, {})); }); return (await cctvCountsCache)[serverId] || 0; }
async function getCctvCounts(serverIds) { const counts = Object.fromEntries(serverIds.map((id) => [id, 0])); try { (await getRecords(schemas.cctvCameras)).forEach((record) => { if (record.serverId in counts) counts[record.serverId] += 1; }); return counts; } catch (error) { if (error?.code !== 'permission-denied') return counts; (await getRecords(schemas.cctv)).forEach((record) => { if (record.recordType === 'camera' && record.serverId in counts) counts[record.serverId] += 1; }); return counts; } }
async function syncCctvCount(serverId) { if (!serverId) return; cctvCountsCache = null; const count = await getCctvCount(serverId); try { await updateDoc(doc(db, 'cctv', serverId), { numberOfCctv: count, updatedAt: serverTimestamp(), updatedBy: currentUser.uid }); } catch { /* The displayed value is still derived from camera records. */ } }
function recordValue(record, key) { return record[key] ?? ''; }
function secretCell(value, id, key) { const revealed = revealSecrets.has(`${id}:${key}`); const label = `${revealed ? 'Hide' : 'Show'} password`; return `<span class="password-cell"><span class="password-value">${revealed ? escapeHtml(value || '—') : value ? '••••••••' : '—'}</span><button class="icon-button secret-toggle" type="button" data-id="${id}" data-key="${key}" title="${label}" aria-label="${label}"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>${revealed ? '<path d="m3 3 18 18"/>' : ''}</svg></button></span>`; }
function toggleSecret(button, value) {
  const key = `${button.dataset.id}:${button.dataset.key}`;
  const revealed = !revealSecrets.has(key);
  if (revealed) revealSecrets.add(key);
  else revealSecrets.delete(key);
  const cell = button.closest('.password-cell');
  cell.querySelector('.password-value').textContent = revealed ? value || '—' : value ? '••••••••' : '—';
  const label = `${revealed ? 'Hide' : 'Show'} password`;
  button.title = label;
  button.setAttribute('aria-label', label);
  button.querySelector('svg').innerHTML = `<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>${revealed ? '<path d="m3 3 18 18"/>' : ''}`;
}
function statusBadge(status) { const value = status || 'Unknown'; const color = value === 'Active' || value === 'In Stock' ? 'green' : value === 'Low Stock' || value === 'Maintenance' ? 'amber' : value === 'Out of Stock' || value === 'Offline' ? 'red' : 'gray'; return `<span class="badge ${color}">${escapeHtml(value)}</span>`; }
function inventoryStatus(record) { const quantity = Number(record.quantity || 0); const threshold = Number(record.minimumStock || 0); return quantity === 0 ? 'Out of Stock' : quantity <= threshold ? 'Low Stock' : 'In Stock'; }
function tableFields(schema) { if (schema.collection === 'tasks') return schema.fields.filter((field) => ['title', 'deadline', 'priority', 'category', 'assignee', 'status'].includes(field.key)); if (schema.collection === 'cctv') return schema.fields.filter((field) => !['user', 'password'].includes(field.key)); if (schema.collection !== 'vouchers') return schema.fields; const statusField = schema.fields.find((field) => field.key === 'status'); return statusField ? [statusField, ...schema.fields.filter((field) => field !== statusField)] : schema.fields; }
function tableColumns(schema) { return tableFields(schema).map((field) => `<th><button class="table-sort" type="button" data-sort-key="${field.key}">${escapeHtml(field.label)} <span class="sort-indicator">↕</span></button></th>`).join(''); }
function recordPermissionPage(schema) { if (schema.collection === 'tasks') return 'tasks'; if (schema.collection === 'vouchers') return 'voucher'; if (schema.collection === 'wirelessAccessPoints') return 'internet'; if (['cctv', 'cctvCameras', 'footageReviews'].includes(schema.collection) || schema.title === 'CCTV cameras') return 'cctv'; return currentPage; }
function tableRow(schema, record) { const cells = tableFields(schema).map((field) => { const value = recordValue(record, field.key); if (schema.collection === 'tasks' && field.key === 'title') return `<td class="task-title-cell"><strong>${escapeHtml(value || 'Untitled task')}</strong>${record.description ? `<span>${escapeHtml(record.description)}</span>` : ''}</td>`; if (schema.collection === 'tasks' && field.key === 'priority') { const color = value === 'Urgent' ? 'red' : value === 'High' ? 'amber' : value === 'Low' ? 'gray' : 'green'; return `<td><span class="badge ${color}">${escapeHtml(value || 'Normal')}</span></td>`; } if (schema.collection === 'tasks' && field.key === 'deadline' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return `<td><time datetime="${escapeHtml(value)}">${escapeHtml(new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }))}</time></td>`; if (field.secret) return `<td>${secretCell(value, record.id, field.key)}</td>`; if (field.key === 'status' && schema.collection === 'vouchers') return `<td><span class="badge ${value === 'Ready' ? 'green' : 'amber'}">${escapeHtml(value || 'Details required')}</span></td>`; if (field.key === 'status') return `<td>${statusBadge(value)}</td>`; if (schema.collection === 'inventory' && field.key === 'quantity') return `<td>${escapeHtml(value)} ${statusBadge(inventoryStatus(record))}</td>`; if (schema.collection === 'cctv' && field.key === 'numberOfCctv') return `<td><button class="button secondary small cctv-count" data-id="${record.id}">${escapeHtml(value || 0)} cameras</button></td>`; return `<td>${escapeHtml(value) || '—'}</td>`; }).join(''); const label = record.title || record.ticketNumber || record.department || record.item || record.ssid || record.extension || record.account || record.location || record.requestDate || record.id; return `<tr class="record-row" tabindex="0" role="button" aria-label="View ${escapeHtml(schema.title)}: ${escapeHtml(label)}" data-id="${escapeHtml(record.id)}">${cells}</tr>`; }
function renderTable(schema, records, search = '') { const needle = search.toLowerCase(); const filtered = records.filter((record) => schema.fields.some((field) => String(recordValue(record, field.key)).toLowerCase().includes(needle))); const state = tableSortState.get(schema.title) || {}; const sortField = schema.fields.find((field) => field.key === state.key); const sorted = [...filtered].sort((first, second) => { if (!sortField) return 0; const firstValue = String(recordValue(first, state.key)); const secondValue = String(recordValue(second, state.key)); const numeric = sortField.type === 'number'; const result = numeric ? Number(firstValue || 0) - Number(secondValue || 0) : firstValue.localeCompare(secondValue, undefined, { numeric: true, sensitivity: 'base' }); return state.direction === 'desc' ? -result : result; }); const emptyState = schema.collection === 'tasks' ? `<div class="empty-state task-empty-state"><strong>No tasks match your search</strong><span>Try another search term.</span></div>` : `<div class="empty-state"><strong>No records found</strong><span>Try a different search or add the first record.</span></div>`; return `<div class="table-wrap"><table class="data-table"><thead><tr>${tableColumns(schema)}</tr></thead><tbody>${sorted.length ? sorted.map((record) => tableRow(schema, record)).join('') : `<tr><td colspan="${tableFields(schema).length}">${emptyState}</td></tr>`}</tbody></table></div>`; }

function localDateValue(date = new Date()) { const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000); return localDate.toISOString().slice(0, 10); }
function formHtml(schema, record = {}) { return `<form id="record-form" data-collection="${schema.collection}" data-id="${record.id || ''}"><div class="form-grid">${schema.fields.map((field) => { const value = field.key === 'createdDate' && schema.collection === 'tasks' ? record.createdDate || localDateValue() : record[field.key] ?? field.defaultValue ?? ''; return `<label class="${field.wide ? 'wide' : ''}">${escapeHtml(field.label)}${field.type === 'status' ? `<span class="badge ${record.status === 'Ready' ? 'green' : 'amber'}">${escapeHtml(record.status || 'Details required')}</span>` : field.type === 'select' ? `<select name="${field.key}" required><option value="">Select ${field.label.toLowerCase()}</option>${field.options.map((option) => `<option ${value === option ? 'selected' : ''}>${option}</option>`).join('')}</select>` : field.type === 'textarea' ? `<textarea name="${field.key}" ${field.required ? 'required' : ''}>${escapeHtml(value || '')}</textarea>` : `<input name="${field.key}" type="${field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : field.secret ? 'password' : 'text'}" value="${escapeHtml(value)}" ${field.required ? 'required' : ''} ${field.min ? `min="${field.min}"` : ''} ${field.computed ? 'readonly' : ''} placeholder="${field.computed ? field.key === 'createdDate' ? 'Set when the task is created' : 'Calculated from camera records' : `Enter ${field.label.toLowerCase()}`}">`}</label>`; }).join('')}</div><div class="modal-actions"><button type="button" class="button ghost close-modal">Cancel</button><button type="submit" class="button primary">${record.id ? 'Save changes' : 'Add record'}</button></div></form>`; }
function openRecordModal(schema, record = {}) { const modal = document.createElement('div'); modal.className = 'modal-backdrop'; modal.innerHTML = `<div class="modal"><div class="modal-header"><div><p class="eyebrow accent">${record.id ? 'EDIT RECORD' : 'NEW RECORD'}</p><h2>${record.id ? 'Update' : 'Add'} ${schema.title.toLowerCase()}</h2></div><button class="icon-button close-modal" aria-label="Close">×</button></div>${formHtml(schema, record)}</div>`; $('#modal-root').append(modal); modal.querySelectorAll('.close-modal').forEach((button) => button.addEventListener('click', () => modal.remove())); modal.querySelector('form').addEventListener('submit', (event) => saveRecord(event, modal, schema, record)); }
async function saveRecord(event, modal, schema, record) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  const data = Object.fromEntries(new FormData(form));
  if (schema.collection === 'inventory') {
    data.quantity = Number(data.quantity);
    data.minimumStock = Number(data.minimumStock);
  }
  if (schema.collection === 'tasks') {
    data.title = data.title.trim();
    data.description = data.description.trim();
    data.category = data.category.trim();
    data.assignee = data.assignee.trim();
    data.createdDate = record.createdDate || data.createdDate || localDateValue();
  }
  if (schema.collection === 'vouchers') {
    data.numberOfVouchers = Number(data.numberOfVouchers);
    data.status = data.code?.trim() && data.expiration && data.type?.trim() && data.dataLimit?.trim() && data.numberOfVouchers > 0 ? 'Ready' : 'Details required';
  }
  if (schema.title === 'CCTV cameras' && currentCctvServerId) {
    data.serverId = currentCctvServerId;
    data.recordType = 'camera';
  }
  const isCctvRegistry = schema.collection === 'cctv' && schema.fields.some((field) => field.key === 'numberOfCctv');
  if (isCctvRegistry) delete data.numberOfCctv;
  try {
    let recordId = record.id;
    if (record.id) {
      await updateDoc(doc(db, schema.collection, record.id), { ...data, updatedAt: serverTimestamp(), updatedBy: currentUser.uid });
    } else {
      const created = await addDoc(collection(db, schema.collection), { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), createdBy: currentUser.uid, updatedBy: currentUser.uid });
      recordId = created.id;
      if (isCctvRegistry) await syncCctvCount(created.id);
    }
    if (schema.title === 'CCTV cameras') await syncCctvCount(currentCctvServerId);
    await addAuditLog(record.id ? 'update' : 'create', schema.collection, recordId, auditDetailsForRecord(schema, data));
    modal.remove();
    toast(record.id ? 'Record updated successfully.' : 'Record added successfully.');
    await renderCurrentPage();
  } catch (error) {
    toast(error?.code === 'permission-denied' && schema.collection === 'vouchers' ? 'Voucher save blocked: publish the latest firestore.rules file with the vouchers rule.' : friendlyError(error), true);
    button.disabled = false;
  }
}
async function deleteRecord(schema, record) { if (!confirm('Delete this record permanently?')) return; try { await deleteDoc(doc(db, schema.collection, record.id)); if (schema.title === 'CCTV cameras') await syncCctvCount(currentCctvServerId); await addAuditLog('delete', schema.collection, record.id, auditDetailsForRecord(schema, record)); toast('Record deleted successfully.'); await renderCurrentPage(); } catch (error) { toast(friendlyError(error), true); } }
function openDetails(schema, record) {
  const permissionPage = recordPermissionPage(schema);
  const taskWorkLogAction = schema.collection === 'tasks' && can('tasks', 'edit') && can('dashboard', 'view')
    ? record.workLogRecordId
      ? '<span class="muted">Recorded in Work Log</span>'
      : '<button class="button secondary" type="button" data-detail-action="record-work-log">Record in Work Log</button>'
    : '';
  const actions = `${can(permissionPage, 'edit') ? '<button class="button secondary" type="button" data-detail-action="edit">Edit</button>' : ''}${can(permissionPage, 'delete') ? '<button class="button danger" type="button" data-detail-action="delete">Delete</button>' : ''}${taskWorkLogAction}`;
  const modal = document.createElement('div');
  modal.className = 'modal-backdrop';
  modal.innerHTML = `<div class="modal"><div class="modal-header"><div><p class="eyebrow accent">RECORD DETAILS</p><h2>${escapeHtml(schema.title)}</h2></div><button class="icon-button close-modal" aria-label="Close">×</button></div><div class="detail-grid">${schema.fields.map((field) => `<div class="detail-item"><label>${escapeHtml(field.label)}</label><p>${field.secret ? secretCell(recordValue(record, field.key), record.id, field.key) : escapeHtml(recordValue(record, field.key)) || '—'}</p></div>`).join('')}</div><div class="modal-actions">${actions}<button class="button ghost close-modal" type="button">Close</button></div></div>`;
  $('#modal-root').append(modal);
  modal.querySelectorAll('.close-modal').forEach((button) => button.addEventListener('click', () => modal.remove()));
  modal.querySelectorAll('.secret-toggle').forEach((button) => button.addEventListener('click', () => {
    toggleSecret(button, recordValue(record, button.dataset.key));
  }));
  modal.querySelector('[data-detail-action="edit"]')?.addEventListener('click', () => {
    modal.remove();
    openRecordModal(schema, record);
  });
  modal.querySelector('[data-detail-action="delete"]')?.addEventListener('click', () => {
    modal.remove();
    deleteRecord(schema, record);
  });
  modal.querySelector('[data-detail-action="record-work-log"]')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await recordTaskInWorkLog(record);
      modal.remove();
      toast('Task recorded in Work Log.');
      await renderCurrentPage();
    } catch (error) {
      toast(friendlyError(error), true);
      button.disabled = false;
    }
  });
}
async function recordTaskInWorkLog(task) {
  const taskRef = doc(db, 'tasks', task.id);
  const reportRef = doc(collection(db, 'dailyAccomplishments'));
  await runTransaction(db, async (transaction) => {
    const taskSnapshot = await transaction.get(taskRef);
    if (!taskSnapshot.exists()) throw new Error('This task no longer exists.');
    const currentTask = taskSnapshot.data();
    if (currentTask.workLogRecordId) throw new Error('This task has already been recorded in the Work Log.');
    const details = currentTask.description?.trim() || currentTask.title;
    transaction.update(taskRef, {
      workLogRecordId: reportRef.id,
      updatedAt: serverTimestamp(),
      updatedBy: currentUser.uid
    });
    transaction.set(reportRef, {
      taskId: task.id,
      reportDate: localDateValue(),
      category: currentTask.category || 'Task',
      title: currentTask.title,
      details,
      performedBy: currentTask.assignee || 'IT team',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: currentUser.uid,
      updatedBy: currentUser.uid
    });
  });
  try {
    await addAuditLog('create', 'dailyAccomplishments', reportRef.id, `Task ${task.title} recorded in Work Log`);
  } catch (error) {
    console.error('Task was recorded in the Work Log, but its audit log could not be recorded.', error);
  }
}
function bindRecordEvents(root, schema) { const refreshTable = (keepFocus = false) => { const search = root.querySelector('#record-search'); const searchValue = search?.value || ''; const table = root.querySelector('.table-wrap'); if (!table) return; const scrollLeft = table.scrollLeft; const scrollTop = table.scrollTop; table.outerHTML = renderTable(schema, currentRecords, searchValue); bindRecordEvents(root, schema); const refreshedTable = root.querySelector('.table-wrap'); if (refreshedTable) { refreshedTable.scrollLeft = scrollLeft; refreshedTable.scrollTop = scrollTop; } const nextSearch = root.querySelector('#record-search'); if (nextSearch) { nextSearch.value = searchValue; if (keepFocus) { nextSearch.focus(); nextSearch.setSelectionRange(searchValue.length, searchValue.length); } } }; root.querySelectorAll('.table-sort').forEach((button) => button.addEventListener('click', () => { const key = button.dataset.sortKey; const previous = tableSortState.get(schema.title); tableSortState.set(schema.title, { key, direction: previous?.key === key && previous.direction === 'asc' ? 'desc' : 'asc' }); refreshTable(); })); root.querySelectorAll('.secret-toggle').forEach((button) => button.addEventListener('click', () => { const record = currentRecords.find((item) => item.id === button.dataset.id); if (record) toggleSecret(button, recordValue(record, button.dataset.key)); })); root.querySelectorAll('.cctv-count').forEach((button) => button.addEventListener('click', () => { currentCctvServerId = button.dataset.id; location.hash = 'cctv-cameras'; })); root.querySelectorAll('.record-row').forEach((row) => { const open = () => { const record = currentRecords.find((item) => item.id === row.dataset.id); if (record) openDetails(schema, record); }; row.addEventListener('click', (event) => { if (!event.target.closest('button, a, input, select, textarea')) open(); }); row.addEventListener('keydown', (event) => { if (event.target === row && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); open(); } }); }); const search = root.querySelector('#record-search'); if (search && search.dataset.bound !== 'true') { search.dataset.bound = 'true'; let searchTimer; search.addEventListener('input', (event) => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { const table = root.querySelector('.table-wrap'); if (!table) return; table.outerHTML = renderTable(schema, currentRecords, event.target.value); bindRecordEvents(root, schema); }, 120); }); } }

function surveillanceTabs(activeTab) { return `<div class="subnav"><button class="tab ${activeTab === 'registry' ? 'active' : ''}" type="button" data-surveillance-tab="cctv">CCTV Registry</button><button class="tab ${activeTab === 'footage' ? 'active' : ''}" type="button" data-surveillance-tab="cctv-footage-review">Footage Review</button></div>`; }
function bindSurveillanceTabs() { $('#view-root').querySelectorAll('[data-surveillance-tab]').forEach((button) => button.addEventListener('click', () => { location.hash = button.dataset.surveillanceTab; })); }
async function renderCrud(schema, options = {}) {
  const root = options.root || $('#view-root');
  currentSchema = schema;
  try {
    currentRecords = await getRecords(schema);
    if (schema.collection === 'cctv') {
      currentRecords = currentRecords.filter((record) => !record.serverId);
      currentRecords = await Promise.all(currentRecords.map(async (record) => ({ ...record, numberOfCctv: await getCctvCount(record.id) })));
    }
  } catch (error) {
    root.innerHTML = `<div class="empty-state"><strong>Unable to load records</strong><span>${escapeHtml(friendlyError(error))}</span></div>`;
    return;
  }
  const canAdd = can(options.permission || currentPage, 'add');
  const isTasks = schema.collection === 'tasks';
  const hasTaskRecords = currentRecords.length > 0;
  const taskEmptyState = `<section class="task-empty-panel"><span class="task-empty-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5h11v15H5V5h2m2-2h5v4H9z"/><path d="m8 13 2 2 2 2 5-5"/></svg></span><div class="task-empty-copy"><h3>No tasks yet</h3><p>Add a task to keep upcoming work, owners, and deadlines organized.</p></div>${canAdd ? '<button class="button primary small" id="add-record" type="button">+ Add task</button>' : ''}</section>`;
  const recordsContent = isTasks && !hasTaskRecords
    ? taskEmptyState
    : `<div class="toolbar"><input id="record-search" type="search" placeholder="${isTasks ? 'Search tasks...' : 'Search records...'}"><span class="spacer"></span><span class="muted">${currentRecords.length} ${isTasks ? 'task' : 'record'}${currentRecords.length === 1 ? '' : 's'}</span></div><div id="record-table">${renderTable(schema, currentRecords)}</div>`;
  root.innerHTML = `<div class="view-header"><div><p class="eyebrow accent">${schema.collection.replace(/[A-Z]/g, ' $&').toUpperCase()}</p><h2>${schema.title}</h2><p>${schema.subtitle || ''}</p></div><div class="view-header-actions">${canAdd && (!isTasks || hasTaskRecords) ? `<button class="button primary" id="add-record">+ Add ${isTasks ? 'task' : 'record'}</button>` : ''}</div></div>${schema.collection === 'cctv' ? surveillanceTabs('registry') : ''}${recordsContent}`;
  if (schema.collection === 'cctv') bindSurveillanceTabs();
  appendExcelExport(root, schema, currentRecords);
  root.querySelector('#add-record')?.addEventListener('click', () => openRecordModal(schema));
  bindRecordEvents(root, schema);
}

async function renderFootageReview() {
  const schema = schemas.footageReviews;
  try {
    currentRecords = await getRecords(schema);
  } catch (error) {
    $('#view-root').innerHTML = `<div class="empty-state"><strong>Unable to load Footage Review records</strong><span>${escapeHtml(friendlyError(error))}</span></div>`;
    return;
  }
  currentSchema = schema;
  $('#view-root').innerHTML = `<div class="view-header"><div><p class="eyebrow accent">SURVEILLANCE</p><h2>Footage Review</h2></div>${can('cctv', 'add') ? '<button class="button primary" id="add-footage-review">+ Add record</button>' : ''}</div>${surveillanceTabs('footage')}<div class="toolbar"><input id="record-search" type="search" placeholder="Search footage requests..."><span class="spacer"></span><span class="muted">${currentRecords.length} request${currentRecords.length === 1 ? '' : 's'}</span></div><div id="record-table">${renderTable(schema, currentRecords)}</div>`;
  bindSurveillanceTabs();
  appendExcelExport($('#view-root'), schema, currentRecords);
  $('#add-footage-review')?.addEventListener('click', () => openRecordModal(schema));
  bindRecordEvents($('#view-root'), schema);
}

async function renderVouchers() {
  const schema = schemas.vouchers;
  try {
    currentRecords = await getRecords(schema);
  } catch (error) {
    $('#view-root').innerHTML = `<div class="empty-state"><strong>Unable to load Voucher records</strong><span>${escapeHtml(friendlyError(error))}</span></div>`;
    return;
  }
  const total = currentRecords.length;
  const canAdd = can('voucher', 'add');
  $('#view-root').innerHTML = `<div class="view-header"><div><p class="eyebrow accent">VOUCHER HISTORY</p><h2>Internet Voucher Records</h2><p></p></div>${canAdd ? `<button class="button primary" id="add-voucher">+ Add voucher</button>` : ''}</div><div class="toolbar"><input id="record-search" type="search" placeholder="Search voucher code, type, limits..."><span class="spacer"></span><span class="muted">${total} request${total === 1 ? '' : 's'}</span></div><div id="record-table">${renderTable(schema, currentRecords)}</div>`;
  appendExcelExport($('#view-root'), schema, currentRecords);
  $('#add-voucher')?.addEventListener('click', () => openRecordModal(schema));
  bindRecordEvents($('#view-root'), schema);
}

async function renderCctvCameras() {
  let schema = schemas.cctvCameras;
  try {
    currentRecords = (await getRecords(schema)).filter((record) => record.serverId === currentCctvServerId);
  } catch (error) {
    if (error?.code !== 'permission-denied') {
      $('#view-root').innerHTML = `<div class="view-header"><div><button class="button ghost small" id="back-to-cctv">← CCTV Registry</button><p class="eyebrow accent section-gap">CAMERA INVENTORY</p><h2>Unable to load camera records</h2><p class="view-header-error">${escapeHtml(friendlyError(error))}</p></div></div>`;
      $('#back-to-cctv').addEventListener('click', () => { currentCctvServerId = null; location.hash = 'cctv'; });
      return;
    }
    schema = { ...schemas.cctvCameras, collection: 'cctv' };
    try {
      currentRecords = (await getRecords(schema)).filter((record) => record.serverId === currentCctvServerId);
    } catch (fallbackError) {
      $('#view-root').innerHTML = `<div class="empty-state"><strong>Unable to load camera records</strong><span>${escapeHtml(friendlyError(fallbackError))}</span></div>`;
      return;
    }
  }
  currentSchema = schema;
  const serverRecords = await getRecords(schemas.cctv).catch(() => []);
  const serverInfo = serverRecords.find((record) => record.id === currentCctvServerId);
  const canAdd = can('cctv', 'add');
  $('#view-root').innerHTML = `<div class="view-header"><div><button class="button ghost small" id="back-to-cctv">← CCTV Registry</button><p class="eyebrow accent section-gap">CAMERA INVENTORY</p><h2>${escapeHtml(serverInfo?.department || 'CCTV server')} cameras</h2><p class="view-header-meta">${escapeHtml(serverInfo?.tcpIp || '')} · ${currentRecords.length} camera record${currentRecords.length === 1 ? '' : 's'}</p></div>${canAdd ? `<button class="button primary" id="add-camera">+ Add camera</button>` : ''}</div><div class="toolbar"><input id="record-search" type="search" placeholder="Search camera IP, type, port, location..."><span class="spacer"></span><span class="muted">${currentRecords.length} record${currentRecords.length === 1 ? '' : 's'}</span></div><div id="record-table">${renderTable(schema, currentRecords)}</div>`;
  appendExcelExport($('#view-root'), schema, currentRecords);
  $('#back-to-cctv').addEventListener('click', () => { currentCctvServerId = null; location.hash = 'cctv'; });
  $('#add-camera')?.addEventListener('click', () => openRecordModal(schema));
  bindRecordEvents($('#view-root'), schema);
}

async function renderInternet() {
  const base = schemas.internet;
  const ap = schemas.wirelessAccessPoints;
  try {
    const [baseRecords, apRecords] = await Promise.all([getRecords(base), getRecords(ap)]);
    $('#view-root').innerHTML = `<div class="view-header"><div><p class="eyebrow accent">CONNECTIVITY</p><h2>Internet & wireless</h2><p>Manage local internet connections and wireless access points.</p></div>${can('internet', 'add') ? `<button class="button primary" id="add-internet">+ Add connection</button>` : ''}</div><div class="subnav"><button class="tab ${currentInternetTab === 'connections' ? 'active' : ''}" data-tab="connections">Internet connections <span>(${baseRecords.length})</span></button><button class="tab ${currentInternetTab === 'access-points' ? 'active' : ''}" data-tab="access-points">Wireless access points <span>(${apRecords.length})</span></button></div><div id="internet-tab"></div>`;
    const draw = (tab) => {
      currentInternetTab = tab;
      const schema = tab === 'connections' ? base : ap;
      const records = tab === 'connections' ? baseRecords : apRecords;
      currentSchema = schema;
      currentRecords = records;
      $('#internet-tab').innerHTML = `<div class="toolbar"><input id="record-search" type="search" placeholder="Search records..."><span class="spacer"></span>${can('internet', 'add') ? `<button class="button secondary small" id="add-tab-record">+ Add ${tab === 'connections' ? 'connection' : 'access point'}</button>` : ''}</div><div class="table-wrap">${renderTable(schema, records).replace('<div class="table-wrap">', '').replace('</div>', '')}</div>`;
      appendExcelExport($('#internet-tab'), schema, records);
      $('#add-tab-record')?.addEventListener('click', () => openRecordModal(schema));
      bindRecordEvents($('#internet-tab'), schema);
    };
    draw(currentInternetTab);
    $('#add-internet')?.addEventListener('click', () => openRecordModal(base));
    $('#view-root').querySelectorAll('[data-tab]').forEach((button) => button.addEventListener('click', () => {
      $('#view-root').querySelectorAll('.tab').forEach((item) => item.classList.remove('active'));
      button.classList.add('active');
      draw(button.dataset.tab);
    }));
  } catch (error) {
    toast(friendlyError(error), true);
  }
}

async function renderTelephone() {
  $('#view-root').innerHTML = `<div class="view-header"><div><p class="eyebrow accent">TELEPHONY</p><h2>Telephone system</h2><p>Switch ports, IP phones, and gateway devices.</p></div></div><div class="subnav">${['telephoneSwitch', 'ipPhones', 'telephoneDevices'].map((key) => `<button class="tab ${currentTelephoneTab === key ? 'active' : ''}" data-tel-tab="${key}">${schemas[key].title}</button>`).join('')}</div><div id="telephone-tab"></div>`;
  const draw = async (key) => {
    currentTelephoneTab = key;
    const schema = schemas[key];
    try {
      currentRecords = await getRecords(schema);
      currentSchema = schema;
      $('#telephone-tab').innerHTML = `<div class="toolbar"><input id="record-search" type="search" placeholder="Search records..."><span class="spacer"></span>${can('telephone', 'add') ? `<button class="button secondary small" id="add-tel-record">+ Add record</button>` : ''}</div><div id="tel-table">${renderTable(schema, currentRecords)}</div>`;
      appendExcelExport($('#telephone-tab'), schema, currentRecords);
      $('#add-tel-record')?.addEventListener('click', () => openRecordModal(schema));
      bindRecordEvents($('#telephone-tab'), schema);
    } catch (error) {
      toast(friendlyError(error), true);
    }
  };
  await draw(currentTelephoneTab);
  $('#view-root').querySelectorAll('[data-tel-tab]').forEach((button) => button.addEventListener('click', async () => {
    $('#view-root').querySelectorAll('.tab').forEach((item) => item.classList.remove('active'));
    button.classList.add('active');
    await draw(button.dataset.telTab);
  }));
}

async function renderDashboard(root = $('#view-root')) { let inventory = []; try { inventory = await getRecords(schemas.inventory); } catch (error) { console.error('Unable to load dashboard inventory.', error); } currentSchema = schemas.inventory; currentRecords = inventory; root.innerHTML = `<div class="dashboard-grid"><div class="panel"><div class="panel-title"><h3>Recent inventory activity</h3><span>${inventory.length} total items</span></div><div class="activity-list">${inventory.slice(0, 5).map((item) => `<div class="activity"><i class="activity-dot"></i><div><strong>${escapeHtml(item.item || 'Unnamed item')} <span class="badge ${inventoryStatus(item) === 'In Stock' ? 'green' : 'amber'}">${inventoryStatus(item)}</span></strong><span>${escapeHtml(item.location || 'Location not set')} · quantity ${escapeHtml(item.quantity)}</span></div></div>`).join('') || '<div class="empty-state">No inventory activity yet.</div>'}</div></div><div class="panel"><div class="panel-title"><h3>Attention needed</h3><span>Inventory</span></div>${inventory.filter((item) => inventoryStatus(item) !== 'In Stock').slice(0, 5).map((item) => `<div class="activity"><i class="activity-dot"></i><div><strong>${escapeHtml(item.item || 'Unnamed item')}</strong><span>${inventoryStatus(item)} · ${escapeHtml(item.quantity)} remaining</span></div></div>`).join('') || '<div class="empty-state">Everything is in stock.</div>'}</div></div>`; }
function renderWorkLogTabs() {
  const taskTab = can('tasks', 'view')
    ? `<button class="tab ${workLogSection === 'tasks' ? 'active' : ''}" id="work-log-tasks-tab" type="button" role="tab" aria-selected="${workLogSection === 'tasks'}" aria-controls="work-log-content" data-work-log-section="tasks">Tasks</button>`
    : '';
  const statisticsTab = can('ticket', 'view')
    ? `<button class="tab ${workLogSection === 'ticket-statistics' ? 'active' : ''}" id="work-log-ticket-statistics-tab" type="button" role="tab" aria-selected="${workLogSection === 'ticket-statistics'}" aria-controls="work-log-content" data-work-log-section="ticket-statistics">Ticket Statistics</button>`
    : '';
  const activeTab = workLogSection === 'tasks'
    ? 'work-log-tasks-tab'
    : workLogSection === 'ticket-statistics'
      ? 'work-log-ticket-statistics-tab'
      : 'work-log-reports-tab';
  return `<div class="subnav work-log-tabs" role="tablist" aria-label="Work Log sections"><button class="tab ${workLogSection === 'reports' ? 'active' : ''}" id="work-log-reports-tab" type="button" role="tab" aria-selected="${workLogSection === 'reports'}" aria-controls="work-log-content" data-work-log-section="reports">Daily Accomplishment Report</button>${taskTab}${statisticsTab}</div><div id="work-log-content" role="tabpanel" aria-labelledby="${activeTab}"></div>`;
}
function ticketStatisticsDate(ticket) {
  if (ticket.createdAt?.toDate) return ticket.createdAt.toDate();
  const requestDate = String(ticket.requestDate || '');
  const dateParts = requestDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateParts) return new Date(Number(dateParts[1]), Number(dateParts[2]) - 1, Number(dateParts[3]));
  const parsed = new Date(requestDate);
  return Number.isNaN(parsed.valueOf()) ? null : parsed;
}
function ticketStatisticsPeriod(anchor, period) {
  const start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  if (period === 'week') {
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return { start, end };
  }
  if (period === 'month') {
    return {
      start: new Date(anchor.getFullYear(), anchor.getMonth(), 1),
      end: new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0)
    };
  }
  return {
    start: new Date(anchor.getFullYear(), 0, 1),
    end: new Date(anchor.getFullYear(), 11, 31)
  };
}
function ticketStatisticsPieChart(title, counts) {
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const total = entries.reduce((sum, [, count]) => sum + count, 0);
  const colors = currentAppearance === 'monochrome'
    ? ['#202124', '#45474b', '#66696e', '#82858a', '#9b9ea3', '#b1b4b8', '#c4c6ca', '#d2d4d7', '#777b80', '#a8abb0']
    : ['#397b88', '#e4a344', '#5a9b70', '#9b78bd', '#d46b5f', '#4b91b8', '#b58a44', '#548b83', '#ce7b9b', '#7784be'];
  const colorFor = (index) => colors[index] || (currentAppearance === 'monochrome'
    ? `hsl(220 3% ${Math.max(28, 72 - index % 10 * 4)}%)`
    : `hsl(${Math.round(index * 137.508 % 360)} 55% 48%)`);
  let angle = -Math.PI / 2;
  const slices = entries.map(([label, count], index) => {
    const color = colorFor(index);
    const nextAngle = angle + count / total * Math.PI * 2;
    let path;
    if (entries.length === 1) {
      path = '<circle cx="100" cy="100" r="96" />';
    } else {
      const startX = 100 + 96 * Math.cos(angle);
      const startY = 100 + 96 * Math.sin(angle);
      const endX = 100 + 96 * Math.cos(nextAngle);
      const endY = 100 + 96 * Math.sin(nextAngle);
      const largeArc = nextAngle - angle > Math.PI ? 1 : 0;
      path = `<path d="M 100 100 L ${startX.toFixed(3)} ${startY.toFixed(3)} A 96 96 0 ${largeArc} 1 ${endX.toFixed(3)} ${endY.toFixed(3)} Z" />`;
    }
    angle = nextAngle;
    return `<g fill="${color}" stroke="var(--surface, #fff)" stroke-width="2">${path}<title>${escapeHtml(label)}: ${count} ticket${count === 1 ? '' : 's'} (${Math.round(count / total * 100)}%)</title></g>`;
  }).join('');
  const legend = entries.map(([label, count], index) => `<li><span class="ticket-statistics-swatch" style="--legend-color:${colorFor(index)}" aria-hidden="true"></span><span class="ticket-statistics-legend-label">${escapeHtml(label)}</span><strong>${count}</strong><span class="ticket-statistics-legend-percent">${Math.round(count / total * 100)}%</span></li>`).join('');
  return `<section class="ticket-statistics-chart panel" aria-label="${escapeHtml(title)}"><h3>${escapeHtml(title)}</h3>${total ? `<div class="ticket-statistics-chart-content"><svg class="ticket-statistics-pie" viewBox="0 0 200 200" role="img" aria-label="${escapeHtml(`${title}: ${entries.map(([label, count]) => `${label} ${count}`).join(', ')}`)}">${slices}</svg><ul class="ticket-statistics-legend">${legend}</ul></div>` : '<p class="ticket-statistics-empty">No tickets in this period.</p>'}</section>`;
}
function renderTicketStatistics(content, tickets) {
  content.classList.add('ticket-statistics-section');
  const today = new Date();
  const { start: initialStart, end: initialEnd } = ticketStatisticsPeriod(today, 'month');
  content.innerHTML = `<section class="ticket-statistics-panel panel"><div class="ticket-statistics-heading"><div><h2>Ticket Statistics</h2><p>Review ticket volume and submission patterns over a selected date range.</p></div><div class="ticket-statistics-filters"><label>Quick range<select id="ticket-statistics-period"><option value="week">Week</option><option value="month" selected>Month</option><option value="year">Year</option></select></label><label>Start date<input id="ticket-statistics-start-date" type="date" value="${localDateValue(initialStart)}" required></label><label>End date<input id="ticket-statistics-end-date" type="date" value="${localDateValue(initialEnd)}" required></label></div></div><div id="ticket-statistics-summary" aria-live="polite"></div><div class="ticket-statistics-charts" id="ticket-statistics-charts"></div></section>`;
  const periodSelect = content.querySelector('#ticket-statistics-period');
  const startDateInput = content.querySelector('#ticket-statistics-start-date');
  const endDateInput = content.querySelector('#ticket-statistics-end-date');
  const updateStatistics = () => {
    if (!startDateInput.value || !endDateInput.value || endDateInput.value < startDateInput.value) {
      content.querySelector('#ticket-statistics-summary').innerHTML = '<p class="ticket-statistics-error" role="alert">Choose a valid date range. The end date must be on or after the start date.</p>';
      content.querySelector('#ticket-statistics-charts').replaceChildren();
      return;
    }
    const start = new Date(`${startDateInput.value}T00:00:00`);
    const end = new Date(`${endDateInput.value}T23:59:59.999`);
    const inPeriod = tickets.filter((ticket) => {
      const date = ticketStatisticsDate(ticket);
      return date && date >= start && date <= end;
    });
    const departmentCounts = {};
    const workTypeCounts = {};
    inPeriod.forEach((ticket) => {
      const department = String(ticket.department || '').trim() || 'Not specified';
      const workType = String(ticket.workType || '').trim() || 'Not specified';
      departmentCounts[department] = (departmentCounts[department] || 0) + 1;
      workTypeCounts[workType] = (workTypeCounts[workType] || 0) + 1;
    });
    const dateFormat = { month: 'short', day: 'numeric', year: 'numeric' };
    const rangeLabel = `${start.toLocaleDateString(undefined, dateFormat)} – ${end.toLocaleDateString(undefined, dateFormat)}`;
    content.querySelector('#ticket-statistics-summary').innerHTML = `<div class="ticket-statistics-summary-grid"><div class="ticket-statistics-total"><span>Total tickets</span><strong>${tickets.length}</strong></div><div class="ticket-statistics-total"><span>Tickets in selected period · ${escapeHtml(rangeLabel)}</span><strong>${inPeriod.length}</strong></div></div>`;
    content.querySelector('#ticket-statistics-charts').innerHTML = `${ticketStatisticsPieChart('Tickets by Department', departmentCounts)}${ticketStatisticsPieChart('Tickets by Work Type', workTypeCounts)}`;
  };
  periodSelect.addEventListener('change', () => {
    const { start, end } = ticketStatisticsPeriod(new Date(), periodSelect.value);
    startDateInput.value = localDateValue(start);
    endDateInput.value = localDateValue(end);
    updateStatistics();
  });
  startDateInput.addEventListener('change', updateStatistics);
  endDateInput.addEventListener('change', updateStatistics);
  updateStatistics();
}
async function renderWorkLog() {
  if ((workLogSection === 'tasks' && !can('tasks', 'view'))
    || (workLogSection === 'ticket-statistics' && !can('ticket', 'view'))) workLogSection = 'reports';
  const root = $('#view-root');
  root.innerHTML = renderWorkLogTabs();
  root.querySelectorAll('[data-work-log-section]').forEach((button) => button.addEventListener('click', async () => {
    workLogSection = button.dataset.workLogSection;
    await renderCurrentPage();
  }));
  const content = root.querySelector('#work-log-content');
  if (workLogSection === 'tasks') {
    content.classList.add('tasks-section');
    await renderCrud(schemas.tasks, { permission: 'tasks', root: content });
    return;
  }
  if (workLogSection === 'ticket-statistics') {
    content.innerHTML = '<div class="empty-state">Loading ticket statistics...</div>';
    try {
      const tickets = await getRecords(schemas.tickets);
      if (!content.isConnected || workLogSection !== 'ticket-statistics') return;
      currentSchema = schemas.tickets;
      currentRecords = tickets;
      renderTicketStatistics(content, tickets);
    } catch (error) {
      console.error('Unable to load ticket statistics.', error);
      if (content.isConnected) content.innerHTML = `<div class="empty-state"><strong>Unable to load ticket statistics</strong><span>${escapeHtml(friendlyError(error))}</span></div>`;
    }
    return;
  }
  await renderDashboard(content);
  await renderDailyAccomplishments(content, { db, collection, getDocs, addDoc, doc, updateDoc, deleteDoc, serverTimestamp, currentUser, currentProfile, can, toast, addAuditLog });
  appendExcelExport(content, schemas.inventory, currentRecords);
}

function renderAppearancePage() {
  const appearanceCards = appearanceOptions.map((option) => `<label class="appearance-option" data-theme-option="${option.id}"><input type="radio" name="appearance" value="${option.id}" ${currentAppearance === option.id ? 'checked' : ''}><span class="appearance-preview appearance-preview-${option.id}" aria-hidden="true"><i></i><i></i><i></i></span><span class="appearance-option-copy"><strong>${option.name}</strong><span>${option.description}</span></span><span class="appearance-check" aria-hidden="true">✓</span></label>`).join('');
  $('#view-root').innerHTML = `<section class="panel appearance-panel" aria-labelledby="appearance-heading"><div class="panel-title"><h3 id="appearance-heading">Workspace theme</h3><span>Choose your preferred workspace style. Your selection is saved to your account.</span></div><div class="appearance-options" role="radiogroup" aria-labelledby="appearance-heading">${appearanceCards}</div></section>`;
  $('#view-root').querySelectorAll('input[name="appearance"]').forEach((input) => input.addEventListener('change', () => {
    const previousAppearance = currentAppearance;
    applyAppearance(input.value);
    saveAppearancePreference(input.value).then((saved) => {
      if (!saved) applyAppearance(previousAppearance);
      $('#view-root').querySelectorAll('.appearance-option').forEach((option) => {
        const selected = option.dataset.themeOption === currentAppearance;
        option.classList.toggle('selected', selected);
        option.querySelector('input').checked = selected;
      });
    });
  }));
  $('#view-root').querySelectorAll('.appearance-option').forEach((option) => option.classList.toggle('selected', option.dataset.themeOption === currentAppearance));
}

async function renderSettings() { return renderEnhancedSettings(); }
function openTicketFormOptionsEditor() {
  const modal = document.createElement('div');
  modal.className = 'modal-backdrop ticket-settings-backdrop';
  const optionGroups = [
    { key: 'departments', title: 'Departments', addLabel: 'department', description: 'Where the request is coming from.' },
    { key: 'workTypes', title: 'Work types', addLabel: 'work type', description: 'The kind of help being requested.' },
    { key: 'priorities', title: 'Priorities', addLabel: 'priority', description: 'How urgent the request is.' }
  ];
  const renderOptionRows = (key) => ticketFormOptions[key].map((option) => {
    const locked = key === 'workTypes' && requiredTicketWorkTypes.includes(option);
    return `<div class="ticket-option-row${locked ? ' is-locked' : ''}"><input type="text" data-ticket-option-value maxlength="80" value="${escapeHtml(option)}" aria-label="${escapeHtml(`${optionGroups.find((group) => group.key === key).title} option`)}"${locked ? ' readonly aria-readonly="true"' : ''}><button class="ticket-option-remove" type="button" data-remove-ticket-option aria-label="${escapeHtml(`Remove ${option}`)}" title="${locked ? 'Required option cannot be removed' : 'Remove option'}"${locked ? ' disabled aria-disabled="true"' : ''}>×</button></div>`;
  }).join('');
  modal.innerHTML = `<section class="modal ticket-settings-modal" role="dialog" aria-modal="true" aria-labelledby="ticket-settings-title"><div class="modal-header"><div><p class="eyebrow accent">PUBLIC REQUEST FORM</p><h2 id="ticket-settings-title">Manage request options</h2></div><button class="icon-button close-ticket-settings" type="button" aria-label="Close settings">×</button></div><p class="ticket-settings-help">Update the choices requestors can select. Changes are shared with the public form and ticket details.</p><form id="ticket-settings-form"><div class="ticket-settings-grid">${optionGroups.map(({ key, title, addLabel, description }) => `<section class="ticket-option-card" data-ticket-option-group="${key}" aria-labelledby="ticket-option-title-${key}"><header class="ticket-option-card-header"><div><h3 id="ticket-option-title-${key}">${title}</h3><p>${description}</p></div><span class="ticket-option-count" data-ticket-option-count>${ticketFormOptions[key].length}</span></header><div class="ticket-option-list">${renderOptionRows(key)}</div><button class="ticket-option-add" type="button" data-add-ticket-option data-add-label="${addLabel}"><span aria-hidden="true">+</span> Add ${addLabel}</button></section>`).join('')}</div><p class="ticket-settings-error" role="alert" hidden></p><div class="modal-actions"><button class="button ghost close-ticket-settings" type="button">Cancel</button><button class="button primary" type="submit">Save changes</button></div></form></section>`;
  $('#modal-root').append(modal);
  const closeSettings = () => modal.remove();
  modal.querySelectorAll('.close-ticket-settings').forEach((button) => button.addEventListener('click', closeSettings));
  modal.addEventListener('click', (event) => { if (event.target === modal) closeSettings(); });
  modal.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeSettings(); });
  const settingsForm = modal.querySelector('#ticket-settings-form');
  settingsForm.addEventListener('click', (event) => {
    const card = event.target.closest('[data-ticket-option-group]');
    if (!card) return;
    if (event.target.closest('[data-add-ticket-option]')) {
      const maximum = card.dataset.ticketOptionGroup === 'workTypes' ? 53 : 50;
      if (card.querySelectorAll('.ticket-option-row').length >= maximum) {
        const errorMessage = settingsForm.querySelector('.ticket-settings-error');
        errorMessage.textContent = `This category can have up to ${maximum} options.`;
        errorMessage.hidden = false;
        return;
      }
      const row = document.createElement('div');
      row.className = 'ticket-option-row';
      row.innerHTML = `<input type="text" data-ticket-option-value maxlength="80" aria-label="${escapeHtml(`${optionGroups.find((group) => group.key === card.dataset.ticketOptionGroup).title} option`)}" placeholder="Enter an option"><button class="ticket-option-remove" type="button" data-remove-ticket-option aria-label="Remove option" title="Remove option">×</button>`;
      card.querySelector('.ticket-option-list').append(row);
      settingsForm.querySelector('.ticket-settings-error').hidden = true;
      row.querySelector('input').focus();
    } else if (event.target.closest('[data-remove-ticket-option]')) {
      event.target.closest('.ticket-option-row').remove();
    } else {
      return;
    }
    card.querySelector('[data-ticket-option-count]').textContent = card.querySelectorAll('.ticket-option-row').length;
  });
  settingsForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = settingsForm.querySelector('button[type="submit"]');
    const errorMessage = settingsForm.querySelector('.ticket-settings-error');
    const nextOptions = {};
    for (const key of Object.keys(defaultTicketFormOptions)) {
      const options = [...new Set([...settingsForm.querySelectorAll(`[data-ticket-option-group="${key}"] [data-ticket-option-value]`)].map((input) => input.value.trim()).filter(Boolean))];
      if (!options.length || options.length > (key === 'workTypes' ? 53 : 50) || options.some((option) => option.length > 80)) {
        errorMessage.textContent = 'Each category must contain valid options within its displayed limit; each option must be 80 characters or fewer.';
        errorMessage.hidden = false;
        return;
      }
      nextOptions[key] = options;
    }
    try {
      Object.assign(nextOptions, normalizeTicketFormOptions(nextOptions));
    } catch (error) {
      errorMessage.textContent = error.message;
      errorMessage.hidden = false;
      return;
    }
    button.disabled = true;
    errorMessage.hidden = true;
    try {
      await setDoc(doc(db, 'ticketSettings', 'form'), { ...nextOptions, updatedAt: serverTimestamp() });
      ticketFormOptions = nextOptions;
      await addAuditLog('update', 'ticketSettings', 'form', 'Ticket request form options updated');
      closeSettings();
      toast('Ticket request form options saved.');
      await renderEnhancedSettings();
      updateBackupControls();
    } catch (error) {
      errorMessage.textContent = friendlyError(error);
      errorMessage.hidden = false;
      button.disabled = false;
    }
  });
  modal.querySelector('[data-ticket-option-value]').focus();
}

async function updateTicketStatus(ticket, status) {
  const ticketRef = doc(db, 'tickets', ticket.id);
  const date = new Date();
  const dateCreated = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const completionRecords = { voucherCreated: false, footageReviewCreated: false };
  await runTransaction(db, async (transaction) => {
    completionRecords.voucherCreated = false;
    completionRecords.footageReviewCreated = false;
    const ticketSnapshot = await transaction.get(ticketRef);
    if (!ticketSnapshot.exists()) throw new Error('This ticket no longer exists.');
    const currentTicket = ticketSnapshot.data();
    const ticketUpdate = { status, statusUpdatedAt: serverTimestamp(), updatedAt: serverTimestamp() };
    const shouldCreateVoucher = status === 'Completed'
      && currentTicket.workType === 'Internet Voucher Request'
      && !currentTicket.voucherRecordId;
    let voucherRef;
    if (shouldCreateVoucher) {
      voucherRef = doc(collection(db, 'vouchers'));
      ticketUpdate.voucherRecordId = voucherRef.id;
    }
    const shouldCreateFootageReview = status === 'Completed'
      && ['CCTV Copy Request', 'CCTV Review Request'].includes(currentTicket.workType)
      && !currentTicket.footageReviewRecordId;
    let footageReviewRef;
    if (shouldCreateFootageReview) {
      footageReviewRef = doc(collection(db, 'footageReviews'));
      ticketUpdate.footageReviewRecordId = footageReviewRef.id;
    }
    transaction.update(ticketRef, ticketUpdate);
    if (voucherRef) {
      transaction.set(voucherRef, {
        ticketId: ticket.id,
        requestDate: currentTicket.requestDate || '',
        dateCreated,
        department: currentTicket.department,
        status: 'Details required',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: currentUser.uid,
        updatedBy: currentUser.uid
      });
      completionRecords.voucherCreated = true;
    }
    if (footageReviewRef) {
      transaction.set(footageReviewRef, {
        ticketId: ticket.id,
        ticketNumber: currentTicket.ticketNumber,
        requestDate: currentTicket.requestDate || '',
        dateCreated,
        department: currentTicket.department,
        requestor: `${currentTicket.firstName} ${currentTicket.lastName}`,
        workType: currentTicket.workType,
        dateNeeded: currentTicket.dateNeeded,
        description: currentTicket.description,
        status: 'Pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: currentUser.uid,
        updatedBy: currentUser.uid
      });
      completionRecords.footageReviewCreated = true;
    }
  });
  return completionRecords;
}

async function renderTickets() {
  const renderGeneration = ++ticketRenderGeneration;
  stopTicketUpdates();
  let tickets;
  try {
    tickets = await getRecords({ collection: 'tickets' });
  } catch (error) {
    if (renderGeneration !== ticketRenderGeneration || currentPage !== 'tickets') return;
    $('#view-root').innerHTML = `<div class="empty-state"><strong>Unable to load tickets</strong><span>${escapeHtml(friendlyError(error))}</span></div>`;
    return;
  }
  if (renderGeneration !== ticketRenderGeneration || currentPage !== 'tickets') return;
  currentSchema = schemas.tickets;
  currentRecords = tickets;
  let settingsWarning = '';
  try {
    const settingsSnapshot = await getDoc(doc(db, 'ticketSettings', 'form'));
    ticketFormOptions = settingsSnapshot.exists()
      ? normalizeTicketFormOptions(settingsSnapshot.data())
      : defaultTicketFormOptions;
  } catch (error) {
    ticketFormOptions = defaultTicketFormOptions;
    settingsWarning = 'Request form options could not be loaded. Default choices are shown; publish the latest firestore.rules to enable configurable options.';
    console.error('Unable to load ticket request form settings.', error);
  }
  if (renderGeneration !== ticketRenderGeneration || currentPage !== 'tickets') return;
  const statuses = ['Submitted', 'Reviewed', 'In Progress', 'Under Investigation', 'Forwarded to Supplier', 'Ready for Pickup', 'Completed', 'On hold'];
  const filterStatuses = [...new Set([...statuses, ...tickets.map((ticket) => ticket.status).filter(Boolean)])];
  $('#view-root').innerHTML = `<div class="view-header"><div><p class="eyebrow accent">IT SERVICE WORK</p><h2>IT Service Request Work Order</h2><p></p></div><div class="ticket-header-actions"><button class="button secondary" id="copy-ticket-link" type="button">Copy request form link</button></div></div>${settingsWarning ? `<p class="ticket-settings-warning" role="status">${escapeHtml(settingsWarning)}</p>` : ''}<div class="ticket-toolbar"><label class="ticket-search-label" for="ticket-search">Search requests</label><input id="ticket-search" type="search" placeholder="Search ticket number, requestor, or department"><label class="ticket-filter-label" for="ticket-status-filter">Status</label><select id="ticket-status-filter"><option value="">All statuses</option>${filterStatuses.map((status) => `<option value="${escapeHtml(status)}">${escapeHtml(status)}</option>`).join('')}</select><span class="muted" id="ticket-count" aria-live="polite">${tickets.length} request${tickets.length === 1 ? '' : 's'}</span><span class="muted" id="ticket-live-status" role="status">Live updates active</span></div><div class="table-wrap ticket-table-wrap"><div class="ticket-table-scroll" id="ticket-table-scroll"><table class="data-table ticket-table"><thead><tr><th>#</th><th>Status</th><th>Ticket Number</th><th>Priority</th><th>Work Type</th><th>Submitted Date/Time</th><th>Date Needed</th><th>Requestor</th><th>Department</th><th>Email</th><th>Contact Number</th></tr></thead><tbody id="ticket-table-body"></tbody></table></div></div><div id="ticket-horizontal-scrollbar" class="ticket-horizontal-scrollbar" role="scrollbar" tabindex="0" aria-label="Scroll tickets horizontally" aria-controls="ticket-table-scroll" aria-orientation="horizontal" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0"><div class="ticket-horizontal-scrollbar-thumb"></div></div><div id="ticket-drawer-root"></div>`;
  appendExcelExport($('#view-root'), schemas.tickets, tickets);
  const body = $('#ticket-table-body');
  const tableScroll = $('#ticket-table-scroll');
  const horizontalScrollbar = $('#ticket-horizontal-scrollbar');
  const scrollbarThumb = horizontalScrollbar.querySelector('.ticket-horizontal-scrollbar-thumb');
  let thumbWidth = 0;
  let dragState = null;
  const syncHorizontalScrollbar = () => {
    const maxScroll = tableScroll.scrollWidth - tableScroll.clientWidth;
    const trackWidth = horizontalScrollbar.clientWidth;
    thumbWidth = maxScroll > 0 ? Math.max(36, trackWidth * tableScroll.clientWidth / tableScroll.scrollWidth) : trackWidth;
    const travel = Math.max(0, trackWidth - thumbWidth);
    const thumbOffset = maxScroll > 0 ? tableScroll.scrollLeft / maxScroll * travel : 0;
    scrollbarThumb.style.width = `${thumbWidth}px`;
    scrollbarThumb.style.transform = `translateX(${thumbOffset}px)`;
    horizontalScrollbar.setAttribute('aria-valuemax', String(Math.max(0, maxScroll)));
    horizontalScrollbar.setAttribute('aria-valuenow', String(Math.round(tableScroll.scrollLeft)));
  };
  tableScroll.addEventListener('scroll', syncHorizontalScrollbar, { passive: true });
  horizontalScrollbar.addEventListener('pointerdown', (event) => {
    const trackBounds = horizontalScrollbar.getBoundingClientRect();
    const maxScroll = tableScroll.scrollWidth - tableScroll.clientWidth;
    if (maxScroll <= 0) return;
    const travel = trackBounds.width - thumbWidth;
    const thumbOffset = tableScroll.scrollLeft / maxScroll * travel;
    if (event.target === scrollbarThumb) {
      dragState = { pointerId: event.pointerId, startX: event.clientX, startOffset: thumbOffset };
      horizontalScrollbar.classList.add('is-dragging');
      horizontalScrollbar.setPointerCapture(event.pointerId);
      event.preventDefault();
      return;
    }
    const targetOffset = Math.max(0, Math.min(travel, event.clientX - trackBounds.left - thumbWidth / 2));
    tableScroll.scrollLeft = targetOffset / travel * maxScroll;
  });
  horizontalScrollbar.addEventListener('pointermove', (event) => {
    if (!dragState || dragState.pointerId !== event.pointerId) return;
    const travel = horizontalScrollbar.clientWidth - thumbWidth;
    if (travel <= 0) return;
    const maxScroll = tableScroll.scrollWidth - tableScroll.clientWidth;
    const offset = Math.max(0, Math.min(travel, dragState.startOffset + event.clientX - dragState.startX));
    tableScroll.scrollLeft = offset / travel * maxScroll;
  });
  const finishScrollbarDrag = (event) => {
    if (!dragState || dragState.pointerId !== event.pointerId) return;
    dragState = null;
    horizontalScrollbar.classList.remove('is-dragging');
  };
  horizontalScrollbar.addEventListener('pointerup', finishScrollbarDrag);
  horizontalScrollbar.addEventListener('pointercancel', finishScrollbarDrag);
  horizontalScrollbar.addEventListener('keydown', (event) => {
    const maxScroll = tableScroll.scrollWidth - tableScroll.clientWidth;
    const pageStep = tableScroll.clientWidth * 0.9;
    const keySteps = { ArrowLeft: -40, ArrowRight: 40, PageUp: -pageStep, PageDown: pageStep, Home: -maxScroll, End: maxScroll };
    if (!(event.key in keySteps)) return;
    event.preventDefault();
    tableScroll.scrollLeft += keySteps[event.key];
  });
  ticketScrollbarResizeObserver = new ResizeObserver(syncHorizontalScrollbar);
  ticketScrollbarResizeObserver.observe(tableScroll);
  ticketScrollbarResizeObserver.observe(tableScroll.querySelector('table'));
  syncHorizontalScrollbar();
  const searchInput = $('#ticket-search');
  const statusFilter = $('#ticket-status-filter');
  const updateStatusOptions = () => {
    const selected = statusFilter.value;
    const availableStatuses = [...new Set([...statuses, ...tickets.map((ticket) => ticket.status).filter(Boolean)])];
    statusFilter.innerHTML = `<option value="">All statuses</option>${availableStatuses.map((status) => `<option value="${escapeHtml(status)}">${escapeHtml(status)}</option>`).join('')}`;
    statusFilter.value = availableStatuses.includes(selected) ? selected : '';
  };
  const drawRows = () => {
    const query = searchInput.value.trim().toLowerCase();
    const status = statusFilter.value;
    const filtered = tickets.filter((ticket) => (!status || ticket.status === status) && [ticket.ticketNumber, ticket.firstName, ticket.lastName, ticket.department, ticket.email, ticket.workType].some((value) => String(value || '').toLowerCase().includes(query)));
    body.innerHTML = filtered.length ? filtered.map((ticket) => {
      const queueNumber = Number.isInteger(ticket.sequence)
        ? ticket.sequence + 1
        : ticket.sequenceCode !== undefined && ticket.sequenceCode !== null && ticket.sequenceCode !== ''
          && Number.isInteger(Number(ticket.sequenceCode))
          ? Number(ticket.sequenceCode) + 1
          : '-';
      const submittedAt = ticket.createdAt ? formatDate(ticket.createdAt) : ticket.requestDate || 'Not recorded';
      return `<tr class="ticket-row" tabindex="0" role="button" aria-label="View ticket ${escapeHtml(ticket.ticketNumber)}" data-ticket-id="${escapeHtml(ticket.id)}"><td>${escapeHtml(queueNumber)}</td><td><span class="ticket-status status-${escapeHtml(ticket.status.toLowerCase().replaceAll(' ', '-'))}">${escapeHtml(ticket.status)}</span></td><td><strong>${escapeHtml(ticket.ticketNumber)}</strong></td><td><span class="ticket-priority priority-${escapeHtml(ticket.priority.toLowerCase())}">${escapeHtml(ticket.priority)}</span></td><td>${escapeHtml(ticket.workType)}</td><td>${escapeHtml(submittedAt)}</td><td>${escapeHtml(ticket.dateNeeded)}</td><td>${escapeHtml(`${ticket.firstName} ${ticket.lastName}`)}</td><td>${escapeHtml(ticket.department)}</td><td>${escapeHtml(ticket.email)}</td><td>${escapeHtml(ticket.contactNumber)}</td></tr>`;
    }).join('') : '<tr><td colspan="11"><div class="empty-state">No matching requests.</div></td></tr>';
  };
  const openTicket = (ticketId) => {
    const ticket = tickets.find((item) => item.id === ticketId);
    if (!ticket) return;
    const drawerRoot = $('#ticket-drawer-root');
    const canEditTicket = can('ticket', 'edit');
    const ticketStatuses = statuses.includes(ticket.status) ? statuses : [...statuses, ticket.status];
    const optionList = (options, selected) => [...new Set([selected, ...options].filter(Boolean))].map((option) => `<option value="${escapeHtml(option)}" ${selected === option ? 'selected' : ''}>${escapeHtml(option)}</option>`).join('');
    const detailForm = canEditTicket
      ? `<form id="ticket-update-form" data-ticket-id="${escapeHtml(ticket.id)}">
          <section class="ticket-detail-section">
            <h3>Details</h3>
            <div class="ticket-edit-grid">
              <label>First name<input name="firstName" maxlength="80" required value="${escapeHtml(ticket.firstName)}"></label>
              <label>Last name<input name="lastName" maxlength="80" required value="${escapeHtml(ticket.lastName)}"></label>
              <label>Email<input name="email" type="email" maxlength="254" required value="${escapeHtml(ticket.email)}"></label>
              <label>Contact number<input name="contactNumber" type="tel" minlength="5" maxlength="30" required value="${escapeHtml(ticket.contactNumber)}"></label>
              <label>Department<select name="department" required>${optionList(ticketFormOptions.departments, ticket.department)}</select></label>
              <label>Work type<select name="workType" required>${optionList(ticketFormOptions.workTypes, ticket.workType)}</select></label>
              <label>Priority<select name="priority" required>${optionList(ticketFormOptions.priorities, ticket.priority)}</select></label>
              <label>Date needed<input name="dateNeeded" type="date" required value="${escapeHtml(ticket.dateNeeded)}"></label>
            </div>
            <label>Description<textarea name="description" minlength="10" maxlength="5000" rows="4" required>${escapeHtml(ticket.description)}</textarea></label>
            <p class="ticket-submitted-date">Date: ${escapeHtml(ticket.requestDate || formatDate(ticket.createdAt))}</p>
            <p class="ticket-save-state" role="status" aria-live="polite"></p>
          </section>
        </form>`
      : `<section class="ticket-detail-section">
          <h3>Details</h3>
          <dl><div><dt>Name</dt><dd>${escapeHtml(`${ticket.firstName} ${ticket.lastName}`)}</dd></div><div><dt>Email</dt><dd><a href="mailto:${escapeHtml(ticket.email)}">${escapeHtml(ticket.email)}</a></dd></div><div><dt>Contact number</dt><dd>${escapeHtml(ticket.contactNumber)}</dd></div><div><dt>Department</dt><dd>${escapeHtml(ticket.department)}</dd></div><div><dt>Work type</dt><dd>${escapeHtml(ticket.workType)}</dd></div><div><dt>Priority</dt><dd>${escapeHtml(ticket.priority)}</dd></div><div><dt>Date needed</dt><dd>${escapeHtml(ticket.dateNeeded)}</dd></div><div><dt>Date</dt><dd>${escapeHtml(ticket.requestDate || formatDate(ticket.createdAt))}</dd></div></dl>
          <p class="ticket-description">${escapeHtml(ticket.description)}</p>
        </section>`;
    const statusControl = canEditTicket
      ? `<label class="ticket-status-field" for="ticket-status-select">Status<select id="ticket-status-select" form="ticket-update-form" name="status">${optionList(ticketStatuses, ticket.status)}</select></label>`
      : `<div class="ticket-status-field"><span>Status</span><strong class="ticket-status status-${escapeHtml(ticket.status.toLowerCase().replaceAll(' ', '-'))}">${escapeHtml(ticket.status)}</strong></div>`;
    const deleteAction = can('ticket', 'delete') ? '<button type="button" role="menuitem" data-ticket-action="delete" class="ticket-more-delete">Delete</button>' : '';
    drawerRoot.innerHTML = `<div class="ticket-drawer-backdrop" data-close-ticket></div><aside class="ticket-drawer" role="dialog" aria-modal="true" aria-labelledby="ticket-drawer-title"><header class="ticket-drawer-header"><div><p class="eyebrow accent">SERVICE REQUEST</p><h2 id="ticket-drawer-title">${escapeHtml(ticket.ticketNumber)}</h2></div><div class="ticket-drawer-header-actions"><div class="ticket-more-actions"><button type="button" class="ticket-more-button" aria-label="Ticket actions" aria-haspopup="true" aria-expanded="false" aria-controls="ticket-more-menu"><span>Actions</span><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="m5 7.5 5 5 5-5"></path></svg></button><div id="ticket-more-menu" class="ticket-more-menu" role="menu" hidden><button type="button" role="menuitem" data-ticket-action="print">Print</button><button type="button" role="menuitem" data-ticket-action="email">Email</button>${deleteAction}</div></div><button class="icon-button" type="button" aria-label="Close ticket details" data-close-ticket>×</button></div></header><div class="ticket-drawer-body">${detailForm}</div><footer class="ticket-drawer-footer">${statusControl}</footer></aside>`;
    drawerRoot.querySelectorAll('[data-close-ticket]').forEach((element) => element.addEventListener('click', () => { drawerRoot.innerHTML = ''; }));
    const moreButton = drawerRoot.querySelector('.ticket-more-button');
    const moreMenu = drawerRoot.querySelector('.ticket-more-menu');
    moreButton.addEventListener('click', () => {
      const open = moreMenu.hidden;
      moreMenu.hidden = !open;
      moreButton.setAttribute('aria-expanded', String(open));
    });
    drawerRoot.addEventListener('click', (event) => {
      if (!moreMenu.hidden && !event.target.closest('.ticket-more-actions')) {
        moreMenu.hidden = true;
        moreButton.setAttribute('aria-expanded', 'false');
      }
    });
    moreMenu.addEventListener('click', async (event) => {
      const action = event.target.closest('[data-ticket-action]')?.dataset.ticketAction;
      moreMenu.hidden = true;
      moreButton.setAttribute('aria-expanded', 'false');
      if (action === 'print') {
        const printWindow = window.open('', '_blank');
        if (!printWindow) {
          toast('Allow pop-ups to print this ticket.', true);
          return;
        }
        const printableFields = [
          ['Ticket number', ticket.ticketNumber],
          ['Date', ticket.requestDate || formatDate(ticket.createdAt)],
          ['Requestor', `${ticket.firstName} ${ticket.lastName}`],
          ['Email', ticket.email],
          ['Contact number', ticket.contactNumber],
          ['Department', ticket.department],
          ['Work type', ticket.workType],
          ['Priority', ticket.priority],
          ['Date needed', ticket.dateNeeded],
          ['Status', ticket.status]
        ];
        printWindow.addEventListener('load', () => {
          printWindow.focus();
          printWindow.print();
        }, { once: true });
        printWindow.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(ticket.ticketNumber)}</title><style>body{font:14px Arial,sans-serif;color:#244854;max-width:760px;margin:40px auto;padding:0 24px}h1{font-size:24px;border-bottom:1px solid #cbd4d8;padding-bottom:14px}dl{display:grid;grid-template-columns:1fr 1fr;gap:14px 24px}dt{font-size:11px;color:#607982;margin-bottom:4px}dd{margin:0;font-weight:600;overflow-wrap:anywhere}.description{margin-top:24px;padding-top:16px;border-top:1px solid #cbd4d8;white-space:pre-wrap;line-height:1.55}@media print{body{margin:0 auto}}</style></head><body><h1>IT Service Request - ${escapeHtml(ticket.ticketNumber)}</h1><dl>${printableFields.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('')}</dl><section class="description"><strong>Description</strong><p>${escapeHtml(ticket.description)}</p></section></body></html>`);
        printWindow.document.close();
      } else if (action === 'email') {
        const subject = `IT Service Request ${ticket.ticketNumber}`;
        const bodyText = [
          `Ticket: ${ticket.ticketNumber}`,
          `Date: ${ticket.requestDate || formatDate(ticket.createdAt)}`,
          `Requestor: ${ticket.firstName} ${ticket.lastName}`,
          `Department: ${ticket.department}`,
          `Work type: ${ticket.workType}`,
          `Priority: ${ticket.priority}`,
          `Date needed: ${ticket.dateNeeded}`,
          `Status: ${ticket.status}`,
          '',
          ticket.description
        ].join('\n');
        const recipient = encodeURIComponent(ticket.email).replace(/%40/gi, '@');
        window.location.href = `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyText)}`;
      } else if (action === 'delete' && can('ticket', 'delete')) {
        if (!window.confirm(`Delete ticket ${ticket.ticketNumber}? This cannot be undone.`)) return;
        const deleteButton = moreMenu.querySelector('[data-ticket-action="delete"]');
        deleteButton.disabled = true;
        try {
          await deleteDoc(doc(db, 'tickets', ticket.id));
          await addAuditLog('delete', 'tickets', ticket.id, `Ticket ${ticket.ticketNumber} deleted`);
          toast('Ticket deleted.');
          await renderTickets();
        } catch (error) {
          toast(friendlyError(error), true);
          deleteButton.disabled = false;
        }
      }
    });
    drawerRoot.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !moreMenu.hidden) {
        moreMenu.hidden = true;
        moreButton.setAttribute('aria-expanded', 'false');
        moreButton.focus();
      }
    });
    const updateForm = drawerRoot.querySelector('#ticket-update-form');
    if (updateForm) {
      const saveState = updateForm.querySelector('.ticket-save-state');
      const saveField = async (control) => {
        const key = control.name;
        const value = control.tagName === 'TEXTAREA' || control.type === 'text' || control.type === 'email' || control.type === 'tel'
          ? control.value.trim()
          : control.value;
        if (value === String(ticket[key] ?? '')) return;
        if (!control.checkValidity() || (control.required && !value) || (control.minLength > 0 && value.length < control.minLength)) {
          control.reportValidity();
          control.value = String(ticket[key] ?? '');
          return;
        }
        const previousValue = ticket[key];
        control.disabled = true;
        saveState.textContent = 'Saving...';
        let saved = false;
        try {
          let completionRecords = { voucherCreated: false, footageReviewCreated: false };
          if (key === 'status') completionRecords = await updateTicketStatus(ticket, value);
          else await updateDoc(doc(db, 'tickets', ticket.id), { [key]: value, updatedAt: serverTimestamp() });
          ticket[key] = value;
          saved = true;
          drawRows();
          let emailDraftOpened = false;
          let emailNotificationRequested = false;
          if (key === 'status') {
            if (ticketNotificationEndpoint) {
              try {
                await requestTicketNotification('status', ticket, { idToken: await currentUser.getIdToken() });
                emailNotificationRequested = true;
              } catch (error) {
                console.error('Ticket status was saved, but its email notification could not be requested.', error);
              }
            } else {
              try {
                openTicketEmailDraft(ticket);
                emailDraftOpened = true;
              } catch (error) {
                console.error('Ticket status was saved, but the requestor email draft could not be opened.', error);
              }
            }
          }
          saveState.textContent = completionRecords.voucherCreated
            ? 'Saved. Voucher record created; details are required.'
            : completionRecords.footageReviewCreated
              ? 'Saved. Footage Review record created.'
              : emailNotificationRequested
                  ? 'Saved. Email notification request submitted.'
              : emailDraftOpened
                  ? 'Saved. Email draft opened; send it to notify the requestor.'
                  : 'Saved';
          await addAuditLog('update', 'tickets', ticket.id, `Ticket ${ticket.ticketNumber}: ${key} updated`);
        } catch (error) {
          if (saved) {
            saveState.textContent = 'Saved, but the audit log could not be recorded.';
            console.error('Ticket was saved, but its audit log could not be recorded.', error);
          } else {
            saveState.textContent = '';
            control.value = String(previousValue ?? '');
            toast(friendlyError(error), true);
          }
        } finally {
          control.disabled = false;
        }
      }
      updateForm.addEventListener('change', (event) => {
        if (event.target.matches('select, input[type="date"]')) saveField(event.target);
      });
      updateForm.addEventListener('focusout', (event) => {
        if (event.target.matches('input:not([type="date"]), textarea')) saveField(event.target);
      });
      updateForm.addEventListener('submit', (event) => event.preventDefault());
      drawerRoot.querySelector('#ticket-status-select').addEventListener('change', (event) => saveField(event.target));
    }
  };
  drawRows();
  $('#ticket-search').addEventListener('input', drawRows);
  $('#ticket-status-filter').addEventListener('change', drawRows);
  body.addEventListener('click', (event) => {
    const row = event.target.closest('[data-ticket-id]');
    if (row) openTicket(row.dataset.ticketId);
  });
  body.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      const row = event.target.closest('[data-ticket-id]');
      if (row) { event.preventDefault(); openTicket(row.dataset.ticketId); }
    }
  });
  $('#copy-ticket-link').addEventListener('click', async () => {
    try {
      const requestUrl = new URL('ticket-request.html', window.location.href).href;
      await navigator.clipboard.writeText(requestUrl);
      toast('Public request form link copied.');
    } catch (error) {
      toast('Unable to copy the request link. Copy the address of ticket-request.html from the browser.', true);
      console.error('Unable to copy the public ticket form URL.', error);
    }
  });
  unsubscribeTickets = onSnapshot(collection(db, 'tickets'), (snapshot) => {
    if (renderGeneration !== ticketRenderGeneration || currentPage !== 'tickets' || !body.isConnected) return;
    const existingTickets = new Map(tickets.map((ticket) => [ticket.id, ticket]));
    const updatedTickets = snapshot.docs
      .map((item) => {
        const updatedTicket = { id: item.id, ...item.data() };
        const existingTicket = existingTickets.get(item.id);
        return existingTicket ? Object.assign(existingTicket, updatedTicket) : updatedTicket;
      })
      .sort((first, second) => (second.updatedAt?.toMillis?.() || 0) - (first.updatedAt?.toMillis?.() || 0));
    tickets.splice(0, tickets.length, ...updatedTickets);
    currentRecords = tickets;
    updateStatusOptions();
    $('#ticket-count').textContent = `${tickets.length} request${tickets.length === 1 ? '' : 's'}`;
    drawRows();
  }, (error) => {
    if (renderGeneration !== ticketRenderGeneration) return;
    console.error('Unable to receive live ticket updates.', error);
    const liveStatus = $('#ticket-live-status');
    if (!liveStatus) return;
    liveStatus.textContent = 'Live updates unavailable';
    toast('Live ticket updates are unavailable. Reload the Tickets page to try again.', true);
    stopTicketUpdates();
  });
}
function defaultPermissions() { return Object.fromEntries(Object.keys(pages).map((key) => [pages[key].permission, { view: pages[key].permission === 'dashboard', add: false, edit: false, delete: false }])); }
function permissionsForRole(role) {
  const permissions = defaultPermissions();
  if (role === 'IT Staff') permissions.dashboard = { view: true, add: true, edit: false, delete: false };
  for (const page of itStaffFullAccessPages) {
    permissions[page] = Object.fromEntries(actions.map((action) => [action, true]));
  }
  for (const page of itStaffViewOnlyPages) {
    permissions[page] = { view: true, add: false, edit: false, delete: false };
  }
  if (role === 'Administrator') {
    for (const page of Object.keys(permissions)) {
      permissions[page] = Object.fromEntries(actions.map((action) => [action, true]));
    }
  } else if (role !== 'IT Staff') {
    return defaultPermissions();
  }
  return permissions;
}
async function removeUserProfile(user) {
  if (!user || !can('settings', 'edit')) return;
  if (user.id === currentUser?.uid) {
    toast('You cannot remove your own user profile.', true);
    return;
  }
  const name = user.displayName || user.email || user.id;
  if (!confirm(`Remove the Firestore profile for ${name}?\n\nThis only removes the app profile; it does not delete the Firebase Authentication account. Use this only after you have deleted that account in Firebase Authentication.`)) return;
  try {
    await deleteDoc(doc(db, 'users', user.id));
    await addAuditLog('delete', 'users', user.id, `Removed Firestore user profile for ${name}`);
    toast('User profile removed from Firestore.');
    await renderCurrentPage();
  } catch (error) {
    toast(friendlyError(error), true);
  }
}
function openUserModal(user = null) {
  const isNewUser = !user;
  const permissions = user?.permissions || defaultPermissions();
  const selectedRole = user?.role === 'Administrator' || user?.role === 'IT Staff' ? user.role : 'Custom';
  const modal = document.createElement('div');
  modal.className = 'modal-backdrop';
  modal.innerHTML = `<div class="modal"><div class="modal-header"><div><p class="eyebrow accent">${isNewUser ? 'NEW ACCOUNT' : 'ACCESS PROFILE'}</p><h2>${escapeHtml(user?.displayName || user?.email || 'Add an account')}</h2></div><button class="icon-button close-modal" type="button" aria-label="Close">×</button></div><form id="user-form"><div class="form-grid"><label>Display name<input name="displayName" value="${escapeHtml(user?.displayName || '')}" required></label>${isNewUser ? '<label>Email<input name="email" type="email" autocomplete="email" required></label><label>Temporary password<input name="password" type="password" autocomplete="new-password" minlength="6" required><span class="muted">At least 6 characters. Share this temporary password securely.</span></label>' : ''}<label>Role<select name="role"><option value="Administrator" ${selectedRole === 'Administrator' ? 'selected' : ''}>Administrator</option><option value="IT Staff" ${selectedRole === 'IT Staff' ? 'selected' : ''}>IT Staff</option><option value="Custom" ${selectedRole === 'Custom' ? 'selected' : ''}>Custom</option></select></label>${isNewUser ? '' : `<label>Status<select name="status"><option value="active" ${user.status !== 'disabled' ? 'selected' : ''}>Active</option><option value="disabled" ${user.status === 'disabled' ? 'selected' : ''}>Disabled</option></select></label>`}</div><div class="custom-permissions"><h3 class="section-gap">Page permissions</h3><div class="permission-grid"><table class="data-table"><thead><tr><th>Page</th>${actions.map((action) => `<th>${action}</th>`).join('')}</tr></thead><tbody>${Object.entries(pages).map(([key, page]) => `<tr><td>${page.label}</td>${actions.map((action) => `<td><input type="checkbox" data-page-permission="${page.permission}" data-action="${action}" ${permissions[page.permission]?.[action] ? 'checked' : ''}></td>`).join('')}</tr>`).join('')}</tbody></table></div></div><div class="modal-actions"><button type="button" class="button ghost close-modal">Cancel</button><button type="submit" class="button primary">${isNewUser ? 'Create account' : 'Save permissions'}</button></div></form></div>`;
  $('#modal-root').append(modal);
  if (isNewUser) {
    modal.querySelector('[name="role"]').value = 'Custom';
    const notice = document.createElement('p');
    notice.className = 'muted';
    notice.textContent = 'This creates a real account in the Firebase project configured for this app, including while previewing locally.';
    modal.querySelector('.form-grid').after(notice);
  }
  modal.querySelectorAll('.close-modal').forEach((button) => button.addEventListener('click', () => modal.remove()));
  modal.querySelector('form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = event.submitter;
    button.disabled = true;
    const form = new FormData(event.currentTarget);
    const role = String(form.get('role'));
    const nextPermissions = permissionsForRole(role);
    if (role === 'Custom') {
      modal.querySelectorAll('[data-page-permission]').forEach((input) => {
        nextPermissions[input.dataset.pagePermission][input.dataset.action] = input.checked;
      });
    }
    const profile = {
      displayName: String(form.get('displayName')).trim(),
      role,
      status: isNewUser ? 'active' : String(form.get('status')),
      permissions: nextPermissions,
      updatedAt: serverTimestamp()
    };
    try {
      if (isNewUser) {
        await setPersistence(accountCreationAuth, inMemoryPersistence);
        let createdUser;
        try {
          const credential = await createUserWithEmailAndPassword(
            accountCreationAuth,
            String(form.get('email')).trim(),
            String(form.get('password'))
          );
          createdUser = credential.user;
          await setDoc(doc(db, 'users', createdUser.uid), {
            ...profile,
            email: createdUser.email,
            createdAt: serverTimestamp()
          });
        } catch (error) {
          if (createdUser) {
            try {
              await deleteUser(createdUser);
            } catch (cleanupError) {
              throw new Error(`Could not save the user profile: ${friendlyError(error)} The Authentication account could not be rolled back: ${friendlyError(cleanupError)}`);
            }
          }
          throw error;
        }
        await addAuditLog('create', 'users', createdUser.uid, `Created account for ${createdUser.email}`);
        toast('Account created. You can edit its access from User Management.');
      } else {
        await updateDoc(doc(db, 'users', user.id), profile);
        if (user.id === currentUser?.uid) {
          currentProfile = {
            ...currentProfile,
            displayName: profile.displayName,
            role: profile.role,
            status: profile.status,
            permissions: profile.permissions
          };
          $('#user-name').textContent = currentProfile.displayName || 'IT User';
          $('#user-role').textContent = currentProfile.role || 'Custom';
          $('#user-avatar').alt = `${currentProfile.displayName || 'User'} profile`;
          localStorage.setItem(profileCacheKey, JSON.stringify({ uid: user.id, profile: currentProfile, savedAt: Date.now() }));
        }
        const enabledPageCount = Object.values(nextPermissions).filter((permission) => Object.values(permission).some(Boolean)).length;
        await addAuditLog('update', 'users', user.id, `Updated access for ${profile.displayName} (${role}; ${enabledPageCount} pages enabled)`);
        toast('Permissions updated successfully.');
      }
      modal.remove();
      await renderCurrentPage();
    } catch (error) {
      toast(friendlyError(error), true);
      button.disabled = false;
    }
  });
}

async function exportWorkbook() { const backup = { format: 'it-management-json-backup', version: 1, exportedAt: new Date().toISOString(), categories: {}, exportErrors: [] }; for (const name of dataCollections) { try { const records = await getRecords({ collection: name }); backup.categories[name] = records.map((record) => Object.fromEntries(Object.entries(record).map(([key, value]) => [key, excelSafeValue(value)]))); } catch (error) { backup.categories[name] = []; backup.exportErrors.push({ collection: name, error: friendlyError(error) }); } } try { const logs = await getRecords({ collection: 'auditLogs' }); backup.categories.auditLogs = logs.map((record) => Object.fromEntries(Object.entries(record).map(([key, value]) => [key, excelSafeValue(value)]))); } catch (error) { backup.categories.auditLogs = []; backup.exportErrors.push({ collection: 'auditLogs', error: friendlyError(error) }); } downloadBlob(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8' }), `it-management-backup-${new Date().toISOString().slice(0, 10)}.json`); await addAuditLog('export', 'all', '', `JSON backup exported${backup.exportErrors.length ? ' with skipped categories' : ''}`); toast(backup.exportErrors.length ? 'JSON backup downloaded; some categories were skipped by Firestore rules.' : 'JSON backup downloaded.'); }
async function importWorkbook(file) {
  let backup;
  try { backup = JSON.parse(await file.text()); } catch { return toast('Invalid JSON backup file.', true); }
  if (backup.format !== 'it-management-json-backup' || !backup.categories) return toast('This is not a valid IT Management backup.', true);
  let restored = 0;
  try {
    for (const [collectionName, records] of Object.entries(backup.categories)) {
      if (![...dataCollections, 'auditLogs'].includes(collectionName) || !Array.isArray(records)) continue;
      for (const row of records) {
        if (!row.id) continue;
        const data = { ...row };
        delete data.id;
        let ticketLinks = null;
        if (collectionName === 'tickets') {
          for (const key of ['createdAt', 'updatedAt']) {
            if (typeof data[key] === 'string') {
              const date = new Date(data[key]);
              if (Number.isNaN(date.valueOf())) throw new Error(`Ticket ${row.id} has an invalid ${key} value.`);
              data[key] = Timestamp.fromDate(date);
            }
          }
          const existingTicket = await getDoc(doc(db, 'tickets', String(row.id)));
          if (existingTicket.exists()) data.createdAt = existingTicket.data().createdAt;
          ticketLinks = {
            ...(data.voucherRecordId ? { voucherRecordId: data.voucherRecordId } : {}),
            ...(data.footageReviewRecordId ? { footageReviewRecordId: data.footageReviewRecordId } : {})
          };
          delete data.voucherRecordId;
          delete data.footageReviewRecordId;
        }
        if (collectionName === 'footageReviews') {
          for (const key of ['createdAt', 'updatedAt']) {
            if (typeof data[key] === 'string') {
              const date = new Date(data[key]);
              if (Number.isNaN(date.valueOf())) throw new Error(`Footage Review record ${row.id} has an invalid ${key} value.`);
              data[key] = Timestamp.fromDate(date);
            }
          }
          data.updatedBy = currentUser.uid;
        }
        await setDoc(doc(db, collectionName, String(row.id)), data, { merge: true });
        if (collectionName === 'tickets' && Object.keys(ticketLinks).length) {
          await updateDoc(doc(db, 'tickets', String(row.id)), { ...ticketLinks, updatedAt: serverTimestamp() });
        }
        restored += 1;
      }
    }
  } catch (error) {
    console.error('Unable to complete the backup restore.', error);
    toast(`Backup restore stopped after ${restored} records: ${friendlyError(error)}`, true);
    await renderSettings();
    return;
  }
  await addAuditLog('import', 'all', '', `JSON backup restored: ${restored} records`);
  toast(`JSON backup restored: ${restored} records.`);
  await renderSettings();
}
async function renderEnhancedSettings() {
  if (!can('settings', 'view')) return;
  let users = [];
  let logs = [];
  try {
    const [userSnapshot, activity] = await Promise.all([getDocs(collection(db, 'users')), getRecords({ collection: 'auditLogs' })]);
    users = userSnapshot.docs.map((item) => {
      const user = { id: item.id, ...item.data() };
      return user.role === 'Viewer' ? { ...user, role: 'Custom' } : user;
    });
    logs = activity.sort((first, second) => auditTimestamp(second) - auditTimestamp(first)).slice(0, 100);
  } catch (error) {
    toast(friendlyError(error), true);
  }
  let ticketSettingsWarning = '';
  try {
    const settingsSnapshot = await getDoc(doc(db, 'ticketSettings', 'form'));
    ticketFormOptions = settingsSnapshot.exists()
      ? normalizeTicketFormOptions(settingsSnapshot.data())
      : defaultTicketFormOptions;
  } catch (error) {
    ticketFormOptions = defaultTicketFormOptions;
    ticketSettingsWarning = 'Form options could not be loaded. Publish the latest firestore.rules to manage them here.';
    console.error('Unable to load ticket request form settings in Settings.', error);
  }
  const pageKeys = Object.keys(pages);
  $('#view-root').innerHTML = `<div class="view-header"><div><p class="eyebrow accent">SYSTEM ADMINISTRATION</p><h2>Settings</h2><p>Manage access, backups, imports, and account activity.</p></div></div><div class="settings-layout"><div class="panel"><div class="panel-title"><h3>Backup Data</h3><span>Administrator tools</span></div><div class="actions settings-tools"><button class="button primary" id="export-workbook">Save Backup</button><label class="button secondary" for="import-workbook">Import JSON backup<input id="import-workbook" type="file" accept=".json,application/json" hidden></label></div><p class="muted">Exports include every application category and audit logs. Imports match records by document ID.</p></div>${can('ticket', 'edit') ? `<section class="panel ticket-form-settings-panel"><div class="panel-title"><div><h3>Ticket request form</h3><span>Manage the choices requestors can select</span></div><span class="ticket-settings-panel-icon" aria-hidden="true">☷</span></div><p class="muted">Edit departments, work types, and priorities shown on the public request form and ticket details.</p>${ticketSettingsWarning ? `<p class="ticket-settings-warning" role="status">${escapeHtml(ticketSettingsWarning)}</p>` : ''}<button class="button secondary" id="ticket-form-settings" type="button">Manage form options</button></section>` : ''}<div class="panel permission-grid"><div class="panel-title"><h3>User management</h3><span>${users.length} profiles</span></div><table class="data-table"><thead><tr><th>User</th><th>Role</th><th>Status</th><th>Permissions</th><th></th></tr></thead><tbody>${users.map((user) => `<tr><td><strong>${escapeHtml(user.displayName || user.email || user.id)}</strong><br><span class="muted">${escapeHtml(user.email || user.id)}</span></td><td>${escapeHtml(user.role || 'Viewer')}</td><td>${statusBadge(user.status || 'active')}</td><td>${pageKeys.filter((key) => user.permissions?.[pages[key].permission]?.view || user.role === 'Administrator').length} pages enabled</td><td><div class="actions">${can('settings', 'edit') ? `<button class="button secondary small edit-user" data-id="${user.id}">Edit access</button>` : ''}</div></td></tr>`).join('') || '<tr><td colspan="5"><div class="empty-state">No profiles found.</div></td></tr>'}</tbody></table></div></div><div class="panel section-gap"><div class="panel-title"><h3>Recent activity</h3><span>Account-attributed audit log</span></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Time</th><th>Account</th><th>Action</th><th>Category</th><th>Details</th></tr></thead><tbody>${logs.map((log) => `<tr><td>${escapeHtml(formatDate(log.createdAt))}</td><td>${escapeHtml(log.userName || log.userEmail || 'Unknown')}</td><td>${escapeHtml(log.action)}</td><td>${escapeHtml(log.collection)}</td><td>${escapeHtml(log.details)}</td></tr>`).join('') || '<tr><td colspan="5"><div class="empty-state">No activity recorded yet.</div></td></tr>'}</tbody></table></div></div>`;
  const recentActivityPanel = [...$('#view-root').querySelectorAll('.panel.section-gap')]
    .find((panel) => panel.querySelector('.panel-title h3')?.textContent === 'Recent activity');
  if (recentActivityPanel) {
    const replacement = document.createElement('div');
    replacement.innerHTML = renderRecentActivity(logs);
    recentActivityPanel.replaceWith(replacement.firstElementChild);
    bindRecentActivity(logs);
  }
  const userManagementPanel = [...$('#view-root').querySelectorAll('.permission-grid')].find((panel) => panel.querySelector('.panel-title h3')?.textContent === 'User management');
  if (userManagementPanel && can('settings', 'edit')) {
    const addButton = document.createElement('button');
    addButton.type = 'button';
    addButton.id = 'add-user-account';
    addButton.className = 'button primary small';
    addButton.textContent = 'Add an account';
    userManagementPanel.querySelector('.panel-title').append(addButton);
    addButton.addEventListener('click', () => openUserModal());
  }
  $('#view-root').querySelectorAll('.edit-user').forEach((button) => {
    const user = users.find((item) => item.id === button.dataset.id);
    if (!user || user.id === currentUser?.uid) return;
    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'button secondary small';
    removeButton.textContent = 'Remove profile';
    removeButton.addEventListener('click', () => removeUserProfile(user));
    button.parentElement.append(removeButton);
  });
  $('#export-workbook').addEventListener('click', exportWorkbook);
  $('#import-workbook').addEventListener('change', (event) => event.target.files[0] && importWorkbook(event.target.files[0]));
  $('#ticket-form-settings')?.addEventListener('click', openTicketFormOptionsEditor);
  $('#view-root').querySelectorAll('.edit-user').forEach((button) => button.addEventListener('click', () => openUserModal(users.find((user) => user.id === button.dataset.id))));
}

async function renderCurrentPage() { if (currentPage !== 'tickets') stopTicketUpdates(); $('#view-root').innerHTML = '<div class="empty-state">Loading workspace...</div>'; if (currentPage === 'appearance') return renderAppearancePage(); if (currentPage === 'work-log') return renderWorkLog(); if (currentPage === 'cctv-cameras') return renderCctvCameras(); if (currentPage === 'cctv-footage-review') return renderFootageReview(); if (currentPage === 'tickets') return renderTickets(); if (currentPage === 'internet') return renderInternet(); if (currentPage === 'telephone') return renderTelephone(); if (currentPage === 'voucher') return renderVouchers(); if (currentPage === 'settings') { await renderEnhancedSettings(); updateBackupControls(); return; } return renderCrud(schemas[currentPage], { permission: currentPage }); }

setPersistence(auth, browserLocalPersistence).catch(() => {});
onAuthStateChanged(auth, (user) => { ticketRenderGeneration += 1; stopTicketUpdates(); appearanceActive = Boolean(user); if (user) initApp(user); else { currentUser = null; currentProfile = null; applyAppearance('corporate'); $('#login-screen').classList.remove('hidden'); $('#app-shell').classList.add('hidden'); hidePageLoader(); } });
