function doPost(e) {
  try {
    const data = e && e.parameter ? e.parameter : {};
    const ticketNumber = data.ticketNumber || '';
    if (!/^IT-REQ-\d{12}$/.test(ticketNumber)) throw new Error('Invalid ticket number.');
    const eventType = data.event;
    const ticket = eventType === 'submitted'
      ? validateSubmittedTicket(data)
      : eventType === 'status'
        ? readAuthorizedStatusTicket(ticketNumber, data.idToken)
        : null;
    if (!ticket) throw new Error('Invalid notification event.');

    const idempotencyKey = makeIdempotencyKey(eventType, ticketNumber, ticket.status, ticket.eventVersion);
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(30000)) throw new Error('Notification service is busy.');
    try {
      const properties = PropertiesService.getScriptProperties();
      if (properties.getProperty(idempotencyKey)) return jsonResponse({ ok: true, duplicate: true });
      if (MailApp.getRemainingDailyQuota() < 1) throw new Error('Daily email quota is exhausted.');
      sendTicketEmail(ticket, eventType);
      properties.setProperty(idempotencyKey, new Date().toISOString());
    } finally {
      lock.releaseLock();
    }
    return jsonResponse({ ok: true });
  } catch (error) {
    console.error('Ticket notification failed: ' + error.message);
    return jsonResponse({ ok: false, error: 'Notification could not be sent.' });
  }
}

function validateSubmittedTicket(data) {
  const challenge = data.turnstileToken || '';
  if (!challenge) throw new Error('Human verification is required.');
  verifyTurnstile(challenge);
  const ticket = {
    ticketNumber: data.ticketNumber,
    firstName: data.firstName || '',
    email: data.email || '',
    workType: data.workType || '',
    dateNeeded: data.dateNeeded || '',
    status: 'Submitted',
    eventVersion: data.ticketNumber
  };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ticket.email)
    || ticket.firstName.length > 80
    || ticket.workType.length > 120
    || !/^\d{4}-\d{2}-\d{2}$/.test(ticket.dateNeeded)
    || !ticket.eventVersion) {
    throw new Error('Ticket details are invalid.');
  }
  return ticket;
}

function verifyTurnstile(token) {
  const response = UrlFetchApp.fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'post',
    payload: {
      secret: requiredProperty('TURNSTILE_SECRET_KEY'),
      response: token
    },
    muteHttpExceptions: true
  });
  if (response.getResponseCode() !== 200) throw new Error('Human verification failed.');
  const result = JSON.parse(response.getContentText());
  const allowedHostname = requiredProperty('ALLOWED_HOSTNAME').toLowerCase();
  if (!result.success || String(result.hostname || '').toLowerCase() !== allowedHostname) {
    throw new Error('Human verification failed.');
  }
}

function readAuthorizedStatusTicket(ticketNumber, idToken) {
  const uid = verifyTicketEditor(idToken);
  const projectId = requiredProperty('FIREBASE_PROJECT_ID');
  const ticketFields = readFirestoreFields('tickets/' + ticketNumber, idToken, projectId);
  const statusFields = readFirestoreFields('users/' + uid, idToken, projectId);
  const status = readString(ticketFields.status);
  const statusUpdatedAt = ticketFields.statusUpdatedAt && ticketFields.statusUpdatedAt.timestampValue;
  const ticket = {
    ticketNumber: readString(ticketFields.ticketNumber),
    firstName: readString(ticketFields.firstName),
    email: readString(ticketFields.email),
    workType: readString(ticketFields.workType),
    dateNeeded: readString(ticketFields.dateNeeded),
    status: status,
    eventVersion: statusUpdatedAt || ''
  };
  if (!statusUpdatedAt
    || ticket.ticketNumber !== ticketNumber
    || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ticket.email)
    || readString(statusFields.status) !== 'active') {
    throw new Error('Ticket or staff authorization is invalid.');
  }
  return ticket;
}

function verifyTicketEditor(idToken) {
  if (!idToken) throw new Error('Staff authentication is required.');
  const apiKey = requiredProperty('FIREBASE_API_KEY');
  const lookup = UrlFetchApp.fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(apiKey),
    {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ idToken: idToken }),
      muteHttpExceptions: true
    }
  );
  if (lookup.getResponseCode() !== 200) throw new Error('Staff authentication is invalid.');
  const users = JSON.parse(lookup.getContentText()).users || [];
  const uid = users[0] && users[0].localId;
  if (!uid) throw new Error('Staff authentication is invalid.');

  const profileFields = readFirestoreFields(
    'users/' + uid,
    idToken,
    requiredProperty('FIREBASE_PROJECT_ID')
  );
  const administrator = readString(profileFields.role) === 'Administrator';
  const ticketEdit = Boolean(
    profileFields.permissions
      && profileFields.permissions.mapValue
      && profileFields.permissions.mapValue.fields
      && profileFields.permissions.mapValue.fields.ticket
      && profileFields.permissions.mapValue.fields.ticket.mapValue
      && profileFields.permissions.mapValue.fields.ticket.mapValue.fields
      && profileFields.permissions.mapValue.fields.ticket.mapValue.fields.edit
      && profileFields.permissions.mapValue.fields.ticket.mapValue.fields.edit.booleanValue
  );
  if (readString(profileFields.status) !== 'active' || (!administrator && !ticketEdit)) {
    throw new Error('Staff member cannot edit tickets.');
  }
  return uid;
}

function readFirestoreFields(path, idToken, projectId) {
  const url = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(projectId)
    + '/databases/(default)/documents/' + path.split('/').map(encodeURIComponent).join('/');
  const response = UrlFetchApp.fetch(url, {
    headers: { Authorization: 'Bearer ' + idToken },
    muteHttpExceptions: true
  });
  if (response.getResponseCode() !== 200) throw new Error('Firestore record could not be read.');
  return JSON.parse(response.getContentText()).fields || {};
}

function sendTicketEmail(ticket, eventType) {
  const subject = eventType === 'submitted'
    ? 'We received your IT service request (' + ticket.ticketNumber + ')'
    : 'Your IT service request status changed (' + ticket.ticketNumber + ')';
  const message = eventType === 'submitted'
    ? 'We received your IT service request. Its current status is ' + ticket.status + '.'
    : 'The status of your IT service request is now ' + ticket.status + '.';
  const body = 'Hello ' + ticket.firstName + ',\n\n' + message + '\n\n'
    + 'Ticket number: ' + ticket.ticketNumber + '\n'
    + 'Work type: ' + ticket.workType + '\n'
    + 'Date needed: ' + ticket.dateNeeded + '\n\n'
    + 'Please keep your ticket number for reference. Contact the IT service team if you have questions.';
  const htmlBody = '<p>Hello ' + escapeHtml(ticket.firstName) + ',</p><p>' + escapeHtml(message)
    + '</p><p><strong>Ticket number:</strong> ' + escapeHtml(ticket.ticketNumber)
    + '<br><strong>Work type:</strong> ' + escapeHtml(ticket.workType)
    + '<br><strong>Date needed:</strong> ' + escapeHtml(ticket.dateNeeded)
    + '</p><p>Please keep your ticket number for reference. Contact the IT service team if you have questions.</p>';
  MailApp.sendEmail({
    to: ticket.email,
    subject: subject,
    body: body,
    htmlBody: htmlBody,
    name: 'IT Service Desk'
  });
}

function makeIdempotencyKey(eventType, ticketNumber, status, eventVersion) {
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    [eventType, ticketNumber, status, eventVersion].join('|')
  );
  const hash = bytes.map(function (byte) {
    return ('0' + (byte & 255).toString(16)).slice(-2);
  }).join('');
  return 'sent_' + hash;
}

function readString(field) {
  return field && typeof field.stringValue === 'string' ? field.stringValue : '';
}

function requiredProperty(name) {
  const value = PropertiesService.getScriptProperties().getProperty(name);
  if (!value) throw new Error('Missing script property: ' + name);
  return value;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, function (character) {
    return {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[character];
  });
}

function jsonResponse(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
