const { Schema, model } = require('mongoose');

// One document per CAPTCHA challenge / lookup attempt. The CAPTCHA answer is NEVER stored.
const gstLookupSchema = new Schema({
  ref: { type: String, required: true, unique: true }, // unguessable id given to the browser
  gstin: { type: String, required: true },
  status: { type: String, enum: ['captcha_issued', 'verified', 'consumed', 'failed'], default: 'captcha_issued' },
  providerSession: { type: String, default: '' }, // opaque session id from the provider (server side only)
  data: { type: Object, default: null }, // normalised taxpayer data actually returned by the provider
  source: { type: String, default: '' },
  fetchedAt: { type: Date },
  failureCode: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
});
gstLookupSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 }); // housekeeping

module.exports = model('GstLookup', gstLookupSchema);
