const test = require('node:test');
const assert = require('node:assert/strict');
const { setup, teardown, registerCompany, gstinFor } = require('./helpers');
const { validateGstin } = require('../src/utils/gstin');
const GstLookup = require('../src/models/GstLookup');
const Company = require('../src/models/Company');

const state = {};
let ctx;
test.before(async () => { ctx = await setup(state); });
test.after(() => teardown(ctx));

test('GSTIN validation: format, state code and checksum', () => {
  assert.equal(validateGstin('27AAPFU0939F1ZV').valid, true);
  assert.equal(validateGstin('27AAPFU0939F1ZX').valid, false); // bad checksum
  assert.equal(validateGstin('99ZZZZZ').valid, false);
  assert.equal(validateGstin('00AAPFU0939F1ZV').valid, false); // unknown state
});

test('malformed GSTIN is rejected by the API before any provider call', async () => {
  const r = await ctx.api().post('/api/gst/captcha').set(ctx.H).send({ gstin: 'BADGSTIN' });
  assert.equal(r.status, 400);
  assert.equal(r.body.error.code, 'VALIDATION_ERROR');
});

test('full flow: captcha -> lookup -> review -> confirm creates company with source + timestamp, captcha never stored', async () => {
  const { res, gstin } = await registerCompany(ctx, '29ABCDE1234F1Z', 'owner1@a.test');
  assert.equal(res.status, 201);
  const c = await Company.findOne({ gstin });
  assert.equal(c.legalName, 'ACME TRADERS PRIVATE LIMITED');
  assert.equal(c.gstVerification.verified, true);
  assert.match(c.gstVerification.source, /Test stub provider/);
  assert.ok(c.gstVerification.lookedUpAt instanceof Date);
  assert.match(c.address, /Indiranagar/);
  const raw = JSON.stringify(await GstLookup.find().lean());
  assert.ok(!raw.includes('abc123'), 'captcha text must not be persisted');
});

test('same GSTIN cannot be registered twice; lookup ref is single-use', async () => {
  const gstin = gstinFor('29ABCDE1234F1Z');
  const r = await ctx.api().post('/api/gst/captcha').set(ctx.H).send({ gstin });
  assert.equal(r.status, 409);
});

test('wrong CAPTCHA -> CAPTCHA_INVALID and a fresh captcha is required; no company created', async () => {
  const gstin = gstinFor('27AAPFU0939F1Z');
  const a = ctx.api();
  const c = await a.post('/api/gst/captcha').set(ctx.H).send({ gstin });
  const l = await a.post('/api/gst/lookup').set(ctx.H).send({ lookupRef: c.body.lookupRef, captcha: 'wrong' });
  assert.equal(l.status, 422); assert.equal(l.body.error.code, 'CAPTCHA_INVALID'); assert.equal(l.body.error.needsNewCaptcha, true);
  const again = await a.post('/api/gst/lookup').set(ctx.H).send({ lookupRef: c.body.lookupRef, captcha: 'abc123' });
  assert.equal(again.body.error.code, 'CAPTCHA_EXPIRED'); // single use
  assert.equal(await Company.countDocuments({ gstin }), 0);
});

test('expired CAPTCHA session', async () => {
  const a = ctx.api();
  const c = await a.post('/api/gst/captcha').set(ctx.H).send({ gstin: gstinFor('27AAPFU0939F1Z') });
  await GstLookup.updateOne({ ref: c.body.lookupRef }, { expiresAt: new Date(Date.now() - 1000) });
  const l = await a.post('/api/gst/lookup').set(ctx.H).send({ lookupRef: c.body.lookupRef, captcha: 'abc123' });
  assert.equal(l.body.error.code, 'CAPTCHA_EXPIRED');
});

test('provider failure modes: not found, timeout, down, mismatching response – never a false success', async () => {
  const gstin = gstinFor('27AAPFU0939F1Z');
  const attempt = async () => {
    const a = ctx.api();
    const c = await a.post('/api/gst/captcha').set(ctx.H).send({ gstin });
    if (c.status !== 200) return c;
    return a.post('/api/gst/lookup').set(ctx.H).send({ lookupRef: c.body.lookupRef, captcha: 'abc123' });
  };
  state.mode = 'notfound'; assert.equal((await attempt()).body.error.code, 'GSTIN_NOT_FOUND');
  state.mode = 'mismatch'; assert.equal((await attempt()).body.error.code, 'GST_INVALID_RESPONSE');
  state.mode = 'slow'; const t = await attempt(); assert.equal(t.status, 504); assert.equal(t.body.error.code, 'GST_TIMEOUT');
  state.mode = 'down'; const d = await attempt(); assert.equal(d.status, 503); assert.equal(d.body.error.code, 'GST_PORTAL_DOWN');
  state.mode = undefined;
  assert.equal(await Company.countDocuments({ gstin }), 0);
});

test('confirmation is required, and a cancelled lookup creates nothing', async () => {
  const a = ctx.api();
  const gstin = gstinFor('07AAAAA0000A1Z');
  const c = await a.post('/api/gst/captcha').set(ctx.H).send({ gstin });
  const l = await a.post('/api/gst/lookup').set(ctx.H).send({ lookupRef: c.body.lookupRef, captcha: 'abc123' });
  const r = await a.post('/api/auth/register-company').set(ctx.H).send({ lookupRef: l.body.lookupRef, confirm: false, owner: { name: 'X Y', email: 'x@y.test', password: 'Passw0rd!x' } });
  assert.equal(r.status, 400);
  assert.equal(await Company.countDocuments({ gstin }), 0);
});

test('register-company cannot be called with client-supplied company data or an unknown lookup ref', async () => {
  const r = await ctx.api().post('/api/auth/register-company').set(ctx.H).send({
    lookupRef: 'f'.repeat(48), confirm: true, company: { gstin: '27AAPFU0939F1ZV', legalName: 'FAKE' },
    owner: { name: 'Fake Owner', email: 'fake@x.test', password: 'Passw0rd!x' },
  });
  assert.equal(r.status, 410);
});

test('GST integration not configured -> clear error, no fake data', async () => {
  const keep = process.env.GST_PROVIDER_BASE_URL;
  const env = require('../src/config/env');
  const prev = env.gst.baseUrl; env.gst.baseUrl = '';
  const r = await ctx.api().post('/api/gst/captcha').set(ctx.H).send({ gstin: gstinFor('19AAAAA0000A1Z') });
  env.gst.baseUrl = prev; process.env.GST_PROVIDER_BASE_URL = keep;
  assert.equal(r.status, 503); assert.equal(r.body.error.code, 'GST_NOT_CONFIGURED');
});
