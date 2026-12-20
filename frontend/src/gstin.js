// Client-side mirror of the server's GSTIN check (the server re-validates; this is only for instant feedback).
const CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const FORMAT = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export function validateGstin(raw) {
  const g = String(raw || '').trim().toUpperCase();
  if (g.length !== 15) return 'GSTIN must be exactly 15 characters.';
  if (!FORMAT.test(g)) return 'GSTIN format is invalid (example: 27AAAAA0000A1Z5).';
  const st = Number(g.slice(0, 2));
  if (!((st >= 1 && st <= 38) || st === 97 || st === 99)) return 'GSTIN has an unknown state code.';
  let sum = 0;
  for (let i = 0; i < 14; i++) { const p = CHARS.indexOf(g[i]) * (i % 2 === 0 ? 1 : 2); sum += Math.floor(p / 36) + (p % 36); }
  if (CHARS[(36 - (sum % 36)) % 36] !== g[14]) return 'GSTIN check character does not match. Re-check for typos.';
  return '';
}
