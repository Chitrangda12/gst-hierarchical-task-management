// Test-only helpers. The stub below stands in for a GST *provider* so we can test OUR error handling and flow.
// It is never used by the app at runtime; the app itself has no mock data.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/gst_task_manager_test';
const http = require('http');
const mongoose = require('mongoose');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const { checkChar } = require('../src/utils/gstin');

const gstinFor = (base14) => base14 + checkChar(base14);

function startProviderStub(handlerState) {
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const s = handlerState;
      res.setHeader('content-type', 'application/json');
      if (req.url === '/captcha') {
        if (s.mode === 'down') { res.statusCode = 503; return res.end('{}'); }
        return res.end(JSON.stringify({ sessionId: 'sess-' + Math.random(), captchaImage: 'iVBORw0KGgo=' }));
      }
      if (req.url === '/search') {
        const { gstin, captcha } = JSON.parse(body);
        if (s.mode === 'slow') return; // never answer -> timeout
        if (captcha === 'wrong') return res.end(JSON.stringify({ errorCode: 'SWEB_X', message: 'Enter valid Captcha' }));
        if (captcha === 'stale') return res.end(JSON.stringify({ errorCode: 'SWEB_Y', message: 'Captcha session expired' }));
        if (s.mode === 'notfound') { res.statusCode = 404; return res.end(JSON.stringify({ message: 'No records found' })); }
        if (s.mode === 'mismatch') return res.end(JSON.stringify({ data: { gstin: 'SOMETHINGELSE0001', lgnm: 'X', sts: 'Active' } }));
        return res.end(JSON.stringify({ data: {
          gstin, lgnm: s.legalName || 'ACME TRADERS PRIVATE LIMITED', tradeNam: 'ACME', rgdt: '01/07/2017', sts: 'Active',
          ctb: 'Private Limited Company', pradr: { addr: { bno: '12', st: 'MG Road', loc: 'Indiranagar', dst: 'Bengaluru', stcd: 'Karnataka', pncd: '560038' } },
        } }));
      }
      res.statusCode = 404; res.end('{}');
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

async function setup(providerState = {}) {
  const server = await startProviderStub(providerState);
  process.env.GST_PROVIDER_BASE_URL = `http://127.0.0.1:${server.address().port}`;
  process.env.GST_PROVIDER_NAME = 'Test stub provider';
  process.env.GST_TIMEOUT_MS = '600';
  await mongoose.connect(process.env.MONGODB_URI);
  await mongoose.connection.dropDatabase();
  const app = require('../src/app');
  const api = () => request.agent(app);
  const H = { 'x-requested-by': 'gst-task-app' };
  return { server, app, api, H };
}
async function teardown(ctx) {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  ctx.server.closeAllConnections(); ctx.server.close();
}

// Registers a company through the REAL flow (captcha -> lookup -> confirm) against the stub provider.
async function registerCompany(ctx, base14, ownerEmail) {
  const agent = ctx.api();
  const gstin = gstinFor(base14);
  const c = await agent.post('/api/gst/captcha').set(ctx.H).send({ gstin });
  const l = await agent.post('/api/gst/lookup').set(ctx.H).send({ lookupRef: c.body.lookupRef, captcha: 'abc123' });
  const r = await agent.post('/api/auth/register-company').set(ctx.H).send({
    lookupRef: l.body.lookupRef, confirm: true, owner: { name: 'Owner ' + base14.slice(2, 5), email: ownerEmail, password: 'Passw0rd!x' },
  });
  return { agent, res: r, gstin };
}

async function addEmployee(ctx, adminAgent, { name, email, role, managerId }) {
  const r = await adminAgent.post('/api/employees').set(ctx.H).send({ name, email, role, managerId: managerId || null });
  const token = new URL(r.body.inviteLink).searchParams.get('token');
  const agent = ctx.api();
  const a = await agent.post('/api/auth/accept-invite').set(ctx.H).send({ token, password: 'Passw0rd!x' });
  return { agent, id: r.body.employee.id, accept: a };
}

module.exports = { setup, teardown, registerCompany, addEmployee, gstinFor, bcrypt };
