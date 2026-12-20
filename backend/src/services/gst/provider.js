/**
 * GST provider adapter – the ONLY file that talks to the outside world for taxpayer data.
 *
 * It does NOT scrape services.gst.gov.in, bypass or solve CAPTCHAs, or call private endpoints.
 * It calls a permitted/licensed provider that YOU configure through environment variables
 * (see docs/GST_INTEGRATION.md). If nothing is configured, every call fails with GST_NOT_CONFIGURED –
 * there is no fallback data and no fake success.
 *
 * Expected provider contract (edit `fetchCaptcha` / `searchTaxpayer` if your provider differs):
 *   GET  {BASE}{CAPTCHA_PATH}  -> { sessionId: string, captchaImage: "<base64 or data: URL>" }
 *   POST {BASE}{SEARCH_PATH}   <- { gstin, captcha, sessionId }  -> taxpayer JSON (GST portal field names)
 */
const env = require('../../config/env');
const errors = require('./errors');

const cfg = () => env.gst;
const isConfigured = () => Boolean(cfg().baseUrl);
const sourceLabel = () => {
  try { return `${cfg().providerName} (${new URL(cfg().baseUrl).host})`; } catch { return cfg().providerName; }
};

async function call(path, { method = 'GET', body } = {}) {
  if (!isConfigured()) throw errors.notConfigured();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg().timeoutMs);
  let res;
  try {
    res = await fetch(cfg().baseUrl + path, {
      method,
      signal: controller.signal,
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        ...(cfg().apiKey ? { [cfg().apiKeyHeader]: cfg().apiKey } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    throw e.name === 'AbortError' ? errors.timeout() : errors.down();
  } finally {
    clearTimeout(timer);
  }

  let json = null;
  try { json = await res.json(); } catch { /* non-JSON body */ }

  if (res.status >= 500) throw errors.down();
  if (res.status === 401 || res.status === 403) throw errors.providerAuth();
  if (res.status === 429) throw errors.rateLimited();

  // Errors can come as HTTP 4xx OR as a 200 with an error body, so inspect both.
  const bodyLooksLikeError = json && (json.errorCode || json.error || json.success === false || json.status === 'error');
  if (!res.ok || bodyLooksLikeError || !json) {
    const text = JSON.stringify(json || {}).toLowerCase();
    if (/captcha/.test(text) && /(expire|timeout|session|stale)/.test(text)) throw errors.captchaExpired();
    if (/captcha/.test(text)) throw errors.captchaInvalid();
    if (res.status === 404 || /(not found|no record|invalid gstin)/.test(text)) throw errors.notFound();
    throw errors.failed();
  }
  return json;
}

async function fetchCaptcha() {
  const json = await call(cfg().captchaPath);
  const image = json.captchaImage || json.captcha || json.image;
  const sessionId = json.sessionId || json.session || json.cookie;
  if (!image || !sessionId) throw errors.invalidResponse();
  const captchaImage = String(image).startsWith('data:') ? image : `data:image/png;base64,${image}`;
  return { sessionId: String(sessionId), captchaImage };
}

// Turns the provider JSON (GST portal field names) into our own shape.
// Throws if the response does not describe the GSTIN we asked about – never "succeeds" on partial data.
function normalise(raw, requestedGstin) {
  const root = (raw && (raw.data || raw.result)) || raw || {};
  const pick = (...keys) => { for (const k of keys) if (root[k] !== undefined && root[k] !== null && root[k] !== '') return String(root[k]); return ''; };
  const gstin = pick('gstin', 'GSTIN').toUpperCase();
  const legalName = pick('lgnm', 'legalName', 'legal_name');
  const status = pick('sts', 'status', 'gstStatus');
  if (gstin !== requestedGstin || !legalName || !status) throw errors.invalidResponse();

  const p = root.pradr || root.principalPlace || {};
  const a = p.addr || p.address || {};
  const address = typeof a === 'string'
    ? a
    : [a.bno, a.flno, a.bnm, a.st, a.loc, a.locality, a.dst, a.stcd, a.pncd].filter(Boolean).join(', ');

  return {
    gstin,
    legalName,
    tradeName: pick('tradeNam', 'tradeName', 'trade_name'),
    registrationDate: pick('rgdt', 'registrationDate', 'registration_date'),
    status,
    constitution: pick('ctb', 'constitution', 'constitutionOfBusiness'),
    taxpayerType: pick('dty', 'taxpayerType'),
    stateJurisdiction: pick('stj', 'stateJurisdiction'),
    address: address || (typeof p.adr === 'string' ? p.adr : pick('adr', 'address')),
  };
}

async function searchTaxpayer({ gstin, captcha, sessionId }) {
  const json = await call(cfg().searchPath, { method: 'POST', body: { gstin, captcha, sessionId } });
  return normalise(json, gstin);
}

module.exports = { isConfigured, sourceLabel, fetchCaptcha, searchTaxpayer, normalise };
