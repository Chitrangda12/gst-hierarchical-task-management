// GSTIN = 2-digit state code + 10-char PAN + entity no. + 'Z' + check character.
const CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const FORMAT = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

function checkChar(first14) {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const value = CHARS.indexOf(first14[i]);
    const product = value * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(product / 36) + (product % 36);
  }
  return CHARS[(36 - (sum % 36)) % 36];
}

function validateGstin(raw) {
  const gstin = String(raw || '').trim().toUpperCase();
  if (gstin.length !== 15) return { valid: false, gstin, reason: 'GSTIN must be exactly 15 characters.' };
  if (!FORMAT.test(gstin)) return { valid: false, gstin, reason: 'GSTIN format is invalid (expected e.g. 27AAAAA0000A1Z5).' };
  const state = Number(gstin.slice(0, 2));
  if (!((state >= 1 && state <= 38) || state === 97 || state === 99)) {
    return { valid: false, gstin, reason: 'GSTIN has an unknown state code.' };
  }
  if (checkChar(gstin.slice(0, 14)) !== gstin[14]) {
    return { valid: false, gstin, reason: 'GSTIN check character does not match. Re-check for typos.' };
  }
  return { valid: true, gstin };
}

module.exports = { validateGstin, checkChar };
