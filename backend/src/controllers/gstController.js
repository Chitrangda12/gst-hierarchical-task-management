const GstLookup = require('../models/GstLookup');
const Company = require('../models/Company');
const provider = require('../services/gst/provider');
const errors = require('../services/gst/errors');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const { randomToken } = require('../utils/crypto');

exports.status = (req, res) => res.json({ configured: provider.isConfigured(), source: provider.isConfigured() ? provider.sourceLabel() : null });

// Step 1: ask the provider for a CAPTCHA challenge. The browser shows it; the HUMAN types the answer.
exports.captcha = asyncHandler(async (req, res) => {
  const { gstin } = req.body;
  if (await Company.exists({ gstin })) throw new AppError(409, 'GSTIN_REGISTERED', 'A workspace is already registered for this GSTIN. Ask your admin for an invite.');
  const { sessionId, captchaImage } = await provider.fetchCaptcha();
  const lookup = await GstLookup.create({
    ref: randomToken(24), gstin, providerSession: sessionId, expiresAt: new Date(Date.now() + 5 * 60 * 1000),
  });
  res.json({ lookupRef: lookup.ref, captchaImage, expiresInSeconds: 300 });
});

// Step 2: send the human-entered CAPTCHA to the provider and keep ONLY what the provider returns.
exports.lookup = asyncHandler(async (req, res) => {
  const { lookupRef, captcha } = req.body;
  const lookup = await GstLookup.findOne({ ref: lookupRef });
  if (!lookup || lookup.status !== 'captcha_issued') throw errors.captchaExpired();
  if (lookup.expiresAt < new Date()) { lookup.status = 'failed'; lookup.failureCode = 'CAPTCHA_EXPIRED'; await lookup.save(); throw errors.captchaExpired(); }

  try {
    const data = await provider.searchTaxpayer({ gstin: lookup.gstin, captcha, sessionId: lookup.providerSession });
    lookup.status = 'verified';
    lookup.data = data;
    lookup.source = provider.sourceLabel();
    lookup.fetchedAt = new Date();
    lookup.expiresAt = new Date(Date.now() + 30 * 60 * 1000); // time to review & confirm
    lookup.providerSession = ''; // not needed any more
    await lookup.save();
    res.json({ lookupRef: lookup.ref, data, source: lookup.source, fetchedAt: lookup.fetchedAt });
  } catch (e) {
    lookup.status = 'failed';
    lookup.failureCode = e.code || 'UNKNOWN';
    lookup.providerSession = '';
    await lookup.save();
    throw e; // single-use: the client must request a fresh CAPTCHA
  }
});
