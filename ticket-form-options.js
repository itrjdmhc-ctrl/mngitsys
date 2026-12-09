export const requiredTicketWorkTypes = Object.freeze([
  'CCTV Copy Request',
  'CCTV Review Request',
  'Internet Voucher Request'
]);

export const defaultTicketFormOptions = Object.freeze({
  departments: ['Administration', 'Finance', 'Human Resources', 'IT', 'Operations', 'Other'],
  workTypes: ['Incident', 'Service Request', 'Equipment Request', 'Account / Access Request', ...requiredTicketWorkTypes, 'Other'],
  priorities: ['Low', 'Normal', 'High', 'Urgent']
});

export function normalizeTicketFormOptions(value = {}) {
  return Object.fromEntries(Object.entries(defaultTicketFormOptions).map(([key, defaults]) => {
    const options = value[key];
    if (options === undefined) return [key, [...defaults]];
    if (!Array.isArray(options)) throw new Error(`Ticket form setting "${key}" must be a list.`);
    const normalized = [...new Set([...options.map((option) => String(option).trim()).filter(Boolean), ...(key === 'workTypes' ? requiredTicketWorkTypes : [])])];
    const maximum = key === 'workTypes' ? 53 : 50;
    if (!normalized.length || normalized.length > maximum || normalized.some((option) => option.length > 80)) {
      throw new Error(`Ticket form setting "${key}" must contain 1–${maximum} options, each 80 characters or fewer.`);
    }
    return [key, normalized];
  }));
}
