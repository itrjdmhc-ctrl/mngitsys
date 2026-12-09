import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
import { getFirestore, doc, getDoc, runTransaction, serverTimestamp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { defaultTicketFormOptions, normalizeTicketFormOptions } from './ticket-form-options.js';
import { requestTicketNotification, ticketNotificationEndpoint, turnstileSiteKey } from './ticket-notifications.js';

const firebaseConfig = {
  apiKey: 'AIzaSyDsrrGpCIkb1Irq_G49oS-DVJ0NU1uIbps',
  authDomain: 'itmanagesys-99831.firebaseapp.com',
  projectId: 'itmanagesys-99831',
  storageBucket: 'itmanagesys-99831.firebasestorage.app',
  messagingSenderId: '1035447164877',
  appId: '1:1035447164877:web:2b4f7305a33367d2bcae84'
};
const db = getFirestore(initializeApp(firebaseConfig));
const form = document.querySelector('#ticket-request-form');
const ticketNumberInput = document.querySelector('#ticket-number');
const errorMessage = document.querySelector('#request-error');
const submitButton = form.querySelector('button[type="submit"]');
const confirmation = document.querySelector('#request-confirmation');
const confirmationDetails = document.querySelector('#confirmation-details');
const confirmationNotificationNote = document.querySelector('#confirmation-notification-note');
let turnstileWidgetId;
let formOptionsLoadFailed = false;
let submittedTicket = null;

function renderTurnstile() {
  if (!ticketNotificationEndpoint || !turnstileSiteKey) return;
  const turnstile = window.turnstile;
  if (!turnstile) {
    window.setTimeout(renderTurnstile, 250);
    return;
  }
  turnstileWidgetId = turnstile.render('#ticket-turnstile', { sitekey: turnstileSiteKey });
}

renderTurnstile();

function populateSelect(name, placeholder, options) {
  const select = form.elements[name];
  select.replaceChildren(new Option(placeholder, ''));
  options.forEach((option) => select.add(new Option(option, option)));
}

async function loadFormOptions() {
  populateSelect('department', 'Your Department / Business Unit', defaultTicketFormOptions.departments);
  populateSelect('workType', 'Select type of work', defaultTicketFormOptions.workTypes);
  populateSelect('priority', 'Select priority', defaultTicketFormOptions.priorities);
  try {
    const snapshot = await getDoc(doc(db, 'ticketSettings', 'form'));
    const options = snapshot.exists()
      ? normalizeTicketFormOptions(snapshot.data())
      : defaultTicketFormOptions;
    populateSelect('department', 'Your Department / Business Unit', options.departments);
    populateSelect('workType', 'Select type of work', options.workTypes);
    populateSelect('priority', 'Select priority', options.priorities);
  } catch (error) {
    console.error('Unable to load public ticket form options.', error);
    formOptionsLoadFailed = true;
    errorMessage.textContent = 'Form options could not be loaded. Default choices are shown; if the request is rejected, contact the IT team to publish the latest firestore.rules.';
    errorMessage.hidden = false;
  }
}

const formOptionsReady = loadFormOptions();

function localDateKey(date = new Date()) {
  return `${String(date.getDate()).padStart(2, '0')}${String(date.getMonth() + 1).padStart(2, '0')}${date.getFullYear()}`;
}

function localDateValue(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function createTicketNumber(dateKey, sequence = 0) {
  return `IT-REQ-${dateKey}${String(sequence).padStart(4, '0')}`;
}

function formatReceiptDate(value) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

function renderConfirmation(ticket, notificationFailed) {
  const details = [
    ['Ticket Number', ticket.ticketNumber],
    ['Date Submitted', formatReceiptDate(ticket.requestDate)],
    ['Requestor', `${ticket.firstName} ${ticket.lastName}`],
    ['Email', ticket.email],
    ['Contact Number', ticket.contactNumber],
    ['Department', ticket.department],
    ['Type of Work', ticket.workType],
    ['Priority', ticket.priority],
    ['Date Needed', formatReceiptDate(ticket.dateNeeded)],
    ['Description', ticket.description || 'Not provided']
  ];
  confirmationDetails.replaceChildren();
  details.forEach(([label, value]) => {
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = label;
    description.textContent = value;
    confirmationDetails.append(term, description);
  });
  confirmationNotificationNote.hidden = !notificationFailed;
  form.hidden = true;
  confirmation.hidden = false;
  confirmation.focus();
}

function createReceiptText(ticket) {
  return [
    'IT SERVICE REQUEST',
    'Forms Submitted',
    '',
    `Ticket Number: ${ticket.ticketNumber}`,
    `Date Submitted: ${formatReceiptDate(ticket.requestDate)}`,
    `Requestor: ${ticket.firstName} ${ticket.lastName}`,
    `Email: ${ticket.email}`,
    `Contact Number: ${ticket.contactNumber}`,
    `Department: ${ticket.department}`,
    `Type of Work: ${ticket.workType}`,
    `Priority: ${ticket.priority}`,
    `Date Needed: ${formatReceiptDate(ticket.dateNeeded)}`,
    `Description: ${ticket.description || 'Not provided'}`
  ].join('\n');
}

document.querySelector('#download-receipt').addEventListener('click', () => {
  if (!submittedTicket) return;
  const receipt = new Blob([createReceiptText(submittedTicket)], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(receipt);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${submittedTicket.ticketNumber}-receipt.txt`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
});

document.querySelector('#print-receipt').addEventListener('click', () => {
  if (submittedTicket) window.print();
});

document.querySelector('#submit-another').addEventListener('click', () => {
  submittedTicket = null;
  form.reset();
  refreshTicketNumberPreview();
  if (!formOptionsLoadFailed) errorMessage.hidden = true;
  confirmationNotificationNote.hidden = true;
  confirmation.hidden = true;
  form.hidden = false;
  form.querySelector('input:not([readonly])').focus();
});

function refreshTicketNumberPreview() {
  const date = new Date();
  ticketNumberInput.value = createTicketNumber(localDateKey(date));
  form.elements.requestDate.value = localDateValue(date);
}

refreshTicketNumberPreview();
window.setInterval(refreshTicketNumberPreview, 60_000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshTicketNumberPreview();
});
const today = new Date();
form.elements.dateNeeded.min = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  await formOptionsReady;
  refreshTicketNumberPreview();
  if (!formOptionsLoadFailed) errorMessage.hidden = true;
  submitButton.disabled = true;
  const values = new FormData(form);
  const ticket = {
    firstName: String(values.get('firstName') || '').trim(),
    lastName: String(values.get('lastName') || '').trim(),
    contactNumber: String(values.get('contactNumber') || '').trim(),
    department: String(values.get('department') || '').trim(),
    email: String(values.get('email') || '').trim(),
    workType: String(values.get('workType') || '').trim(),
    priority: String(values.get('priority') || '').trim(),
    dateNeeded: String(values.get('dateNeeded') || ''),
    description: String(values.get('description') || '').trim(),
    status: 'Submitted'
  };
  let submittedTicketNumber;
  try {
    let submittedRequestDate = '';
    await runTransaction(db, async (transaction) => {
      const requestToday = new Date();
      const ticketDate = localDateKey(requestToday);
      const requestDate = localDateValue(requestToday);
      const counterReference = doc(db, 'ticketCounters', ticketDate);
      const counterSnapshot = await transaction.get(counterReference);
      const sequence = counterSnapshot.exists() ? counterSnapshot.data().lastNumber : 0;
      if (!Number.isInteger(sequence) || sequence < 0 || sequence >= 10000) {
        throw new Error('The ticket number limit for today has been reached. Please contact the IT team.');
      }
      submittedTicketNumber = createTicketNumber(ticketDate, sequence);
      submittedRequestDate = requestDate;
      transaction.set(counterReference, { lastNumber: sequence + 1, lastTicketNumber: submittedTicketNumber });
      transaction.set(doc(db, 'tickets', submittedTicketNumber), {
        ...ticket,
        requestDate,
        ticketNumber: submittedTicketNumber,
        ticketDate,
        sequence,
        sequenceCode: String(sequence).padStart(4, '0'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    });
    let notificationFailed = false;
    if (ticketNotificationEndpoint) {
      const turnstileToken = turnstileWidgetId === undefined
        ? ''
        : window.turnstile?.getResponse(turnstileWidgetId) || '';
      try {
        await requestTicketNotification('submitted', {
          ...ticket,
          ticketNumber: submittedTicketNumber
        }, { turnstileToken });
      } catch (error) {
        console.error('The request was saved, but its confirmation email could not be requested.', error);
        notificationFailed = true;
      }
    }
    submittedTicket = {
      ...ticket,
      ticketNumber: submittedTicketNumber,
      requestDate: submittedRequestDate
    };
    if (turnstileWidgetId !== undefined) window.turnstile?.reset(turnstileWidgetId);
    renderConfirmation(submittedTicket, notificationFailed);
  } catch (error) {
    console.error('Unable to submit the IT service request.', error);
    errorMessage.textContent = error?.code === 'permission-denied'
      ? 'Request submission is not enabled yet. Publish the updated Firestore rules or contact the IT team.'
      : error?.message?.includes('ticket number limit')
        ? error.message
        : 'We could not submit your request. Please check your connection and try again.';
    errorMessage.hidden = false;
  } finally {
    submitButton.disabled = false;
  }
});
