// Every failure mode of the lookup maps to a stable code the UI can explain to the user.
const AppError = require('../../utils/AppError');
const gstError = (status, code, message, extra) => new AppError(status, code, message, extra);
module.exports = {
  notConfigured: () => gstError(503, 'GST_NOT_CONFIGURED', 'Live GST lookup is not configured on this server yet, so a company cannot be registered. See docs/GST_INTEGRATION.md.'),
  captchaInvalid: () => gstError(422, 'CAPTCHA_INVALID', 'The CAPTCHA text was incorrect. A new CAPTCHA has been requested – please try again.', { needsNewCaptcha: true }),
  captchaExpired: () => gstError(422, 'CAPTCHA_EXPIRED', 'The CAPTCHA expired. Please load a new one and retry.', { needsNewCaptcha: true }),
  notFound: () => gstError(404, 'GSTIN_NOT_FOUND', 'No taxpayer record was found for this GSTIN.', { needsNewCaptcha: true }),
  timeout: () => gstError(504, 'GST_TIMEOUT', 'The GST service did not respond in time. Please retry in a moment.', { needsNewCaptcha: true }),
  down: () => gstError(503, 'GST_PORTAL_DOWN', 'The GST service is unreachable or returned a server error. Please retry later.', { needsNewCaptcha: true }),
  providerAuth: () => gstError(503, 'GST_PROVIDER_AUTH', 'The GST data provider rejected this server\'s credentials. Contact the administrator.'),
  rateLimited: () => gstError(429, 'GST_RATE_LIMITED', 'The GST service is rate limiting requests. Please wait a minute and retry.', { needsNewCaptcha: true }),
  invalidResponse: () => gstError(502, 'GST_INVALID_RESPONSE', 'The GST service returned data we could not trust (missing or mismatching fields). Nothing was saved.', { needsNewCaptcha: true }),
  failed: (msg) => gstError(502, 'GST_LOOKUP_FAILED', msg || 'The GST lookup failed. Please retry.', { needsNewCaptcha: true }),
};
