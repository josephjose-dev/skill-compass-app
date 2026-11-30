import { randomInt } from 'node:crypto';

const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const reportIdPattern = /^(?:[0-9]{4}-[1-9][0-9]{2}|SC-[A-Z0-9-]{3,16}-[0123456789ABCDEFGHJKMNPQRSTVWXYZ]{4})$/;
export function generateReportId(code = 'WEB') {
  return `SC-${code}-${Array.from({ length: 4 }, () => alphabet[randomInt(32)]).join('')}`;
}
