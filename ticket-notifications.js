export const ticketNotificationEndpoint = 'https://script.google.com/macros/s/AKfycbwhw5xdNAPAEQ-jdZadDO2hombXS6ipUw22v-kNl3aCTmPTtmTqFh8PKd817hZk7Hz3/exec';
export const turnstileSiteKey = '0x4AAAAAAF6xYajVQZtNZD0o';

export function openTicketEmailDraft(ticket) {
  const subject = `IT request ${ticket.ticketNumber}: ${ticket.status}`;
  const body = [
    `Hello ${ticket.firstName},`,
    '',
    `The status of your IT service request ${ticket.ticketNumber} is now ${ticket.status}.`,
    '',
    `Work type: ${ticket.workType}`,
    `Date needed: ${ticket.dateNeeded}`,
    '',
    'Please contact the IT service team if you have any questions.'
  ].join('\n');
  window.location.href = `mailto:${encodeURIComponent(ticket.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export async function requestTicketNotification(event, ticket, { idToken = '', turnstileToken = '' } = {}) {
  if (!ticketNotificationEndpoint) return false;
  const body = new URLSearchParams({
    event,
    ticketNumber: ticket.ticketNumber,
    firstName: ticket.firstName,
    email: ticket.email,
    workType: ticket.workType,
    dateNeeded: ticket.dateNeeded
  });
  if (idToken) body.set('idToken', idToken);
  if (turnstileToken) body.set('turnstileToken', turnstileToken);
  await fetch(ticketNotificationEndpoint, {
    method: 'POST',
    mode: 'no-cors',
    body
  });
  return true;
}
