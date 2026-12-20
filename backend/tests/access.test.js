const test = require('node:test');
const assert = require('node:assert/strict');
const { setup, teardown, registerCompany, addEmployee } = require('./helpers');
const User = require('../src/models/User');

let ctx; let A; let B; const people = {};
test.before(async () => {
  ctx = await setup({});
  A = await registerCompany(ctx, '29ABCDE1234F1Z', 'admin@a.test');
  B = await registerCompany(ctx, '27AAPFU0939F1Z', 'admin@b.test');
  people.manager = await addEmployee(ctx, A.agent, { name: 'Mina Manager', email: 'm@a.test', role: 'manager' });
  people.lead = await addEmployee(ctx, A.agent, { name: 'Leo Lead', email: 'l@a.test', role: 'team_lead', managerId: people.manager.id });
  people.emp = await addEmployee(ctx, A.agent, { name: 'Eve Emp', email: 'e@a.test', role: 'employee', managerId: people.lead.id });
  people.emp2 = await addEmployee(ctx, A.agent, { name: 'Eli Emp', email: 'e2@a.test', role: 'employee', managerId: people.manager.id });
  people.otherLead = await addEmployee(ctx, A.agent, { name: 'Olga Lead', email: 'ol@a.test', role: 'team_lead' });
  people.empB = await addEmployee(ctx, B.agent, { name: 'Bob Emp', email: 'bob@b.test', role: 'employee' });
});
test.after(() => teardown(ctx));
const mk = (agent, body) => agent.post('/api/tasks').set(ctx.H).send({ title: 'Task title', ...body });

test('auth: wrong password, duplicate email, unauthenticated API, logout', async () => {
  assert.equal((await ctx.api().post('/api/auth/login').set(ctx.H).send({ email: 'admin@a.test', password: 'nope-nope1' })).status, 401);
  const dup = await A.agent.post('/api/employees').set(ctx.H).send({ name: 'Dup Person', email: 'm@a.test', role: 'employee' });
  assert.equal(dup.status, 409);
  assert.equal((await ctx.api().get('/api/tasks')).status, 401);
  const ag = ctx.api();
  await ag.post('/api/auth/login').set(ctx.H).send({ email: 'admin@a.test', password: 'Passw0rd!x' }).expect(200);
  await ag.get('/api/auth/me').expect(200);
  await ag.post('/api/auth/logout').set(ctx.H).expect(200);
  await ag.get('/api/auth/me').expect(401);
});

test('passwords are hashed; weak passwords rejected; CSRF header required', async () => {
  const u = await User.findOne({ email: 'admin@a.test' }).select('+passwordHash');
  assert.match(u.passwordHash, /^\$2[aby]\$/);
  assert.notEqual(u.passwordHash, 'Passw0rd!x');
  const inv = await A.agent.post('/api/employees').set(ctx.H).send({ name: 'Weak Pass', email: 'weak@a.test', role: 'employee' });
  const token = new URL(inv.body.inviteLink).searchParams.get('token');
  for (const pw of ['short1', 'allletters', '12345678']) {
    assert.equal((await ctx.api().post('/api/auth/accept-invite').set(ctx.H).send({ token, password: pw })).status, 400);
  }
  const noHeader = await A.agent.post('/api/employees').send({ name: 'No Header', email: 'nh@a.test', role: 'employee' });
  assert.equal(noHeader.status, 403); assert.equal(noHeader.body.error.code, 'CSRF');
});

test('password reset: no account enumeration, invalid token rejected', async () => {
  const r1 = await ctx.api().post('/api/auth/forgot-password').set(ctx.H).send({ email: 'ghost@nowhere.test' });
  const r2 = await ctx.api().post('/api/auth/forgot-password').set(ctx.H).send({ email: 'admin@a.test' });
  assert.deepEqual(r1.body, r2.body);
  const bad = await ctx.api().post('/api/auth/reset-password').set(ctx.H).send({ token: 'z'.repeat(40), password: 'Newpass123' });
  assert.equal(bad.status, 400);
});

test('hierarchy: manager can assign downstream, team lead only to own reports, employee cannot assign', async () => {
  assert.equal((await mk(people.manager.agent, { assigneeId: people.emp.id })).status, 201); // 2 levels down
  assert.equal((await mk(people.lead.agent, { assigneeId: people.emp.id })).status, 201);
  const sideways = await mk(people.lead.agent, { assigneeId: people.emp2.id }); // reports to manager, not lead
  assert.equal(sideways.status, 403); assert.equal(sideways.body.error.code, 'OUT_OF_SCOPE');
  assert.equal((await mk(people.lead.agent, { assigneeId: people.manager.id })).status, 403); // upwards
  assert.equal((await mk(people.emp.agent, { assigneeId: people.emp.id })).status, 403); // employee
  assert.equal((await mk(A.agent, { assigneeId: people.emp2.id })).status, 201); // admin anyone
});

test('role escalation attempts are blocked', async () => {
  const self = await people.emp.agent.patch(`/api/employees/${people.emp.id}`).set(ctx.H).send({ role: 'admin' });
  assert.equal(self.status, 403);
  const toAdmin = await A.agent.patch(`/api/employees/${people.emp.id}`).set(ctx.H).send({ role: 'admin' });
  assert.equal(toAdmin.status, 400); // admin is not an assignable role
  const list = await people.emp.agent.get('/api/employees'); assert.equal(list.status, 403);
  const invite = await people.manager.agent.post('/api/employees').set(ctx.H).send({ name: 'Sneaky One', email: 's@a.test', role: 'manager' });
  assert.equal(invite.status, 403);
});

test('reporting-line rules: manager must outrank report; role change blocked when reports would be above', async () => {
  const bad = await A.agent.patch(`/api/employees/${people.manager.id}`).set(ctx.H).send({ managerId: people.emp.id });
  assert.equal(bad.status, 400); assert.equal(bad.body.error.code, 'BAD_HIERARCHY');
  const demote = await A.agent.patch(`/api/employees/${people.lead.id}`).set(ctx.H).send({ role: 'employee' });
  assert.equal(demote.status, 400); assert.equal(demote.body.error.code, 'HAS_REPORTS');
});

test('visibility: employee sees only own tasks; lead sees team; unrelated lead sees none', async () => {
  const mine = await people.emp.agent.get('/api/tasks').expect(200);
  assert.ok(mine.body.items.length >= 2);
  assert.ok(mine.body.items.every((t) => t.assignee.name === 'Eve Emp'));
  const other = await people.otherLead.agent.get('/api/tasks').expect(200);
  assert.equal(other.body.total, 0);
  const t = mine.body.items[0];
  assert.equal((await people.otherLead.agent.get(`/api/tasks/${t.id}`)).status, 404);
  assert.equal((await people.emp2.agent.get(`/api/tasks/${t.id}`)).status, 404);
});

test('status workflow + activity history + overdue + reassign', async () => {
  const created = await mk(people.manager.agent, { assigneeId: people.emp.id, dueDate: '2020-01-01', priority: 'urgent' });
  const id = created.body.task.id;
  const dash1 = await people.emp.agent.get('/api/dashboard').expect(200);
  assert.ok(dash1.body.mine.overdue >= 1);
  assert.equal((await people.emp.agent.patch(`/api/tasks/${id}/status`).set(ctx.H).send({ status: 'in_progress' })).status, 200);
  assert.equal((await people.emp.agent.patch(`/api/tasks/${id}/status`).set(ctx.H).send({ status: 'completed' })).status, 200);
  assert.equal((await people.emp.agent.patch(`/api/tasks/${id}/status`).set(ctx.H).send({ status: 'todo' })).status, 403); // cannot reopen
  assert.equal((await people.manager.agent.patch(`/api/tasks/${id}/status`).set(ctx.H).send({ status: 'in_progress' })).status, 200); // manager can
  assert.equal((await people.emp.agent.patch(`/api/tasks/${id}`).set(ctx.H).send({ title: 'Hacked title' })).status, 403); // employee cannot edit
  const re = await people.manager.agent.patch(`/api/tasks/${id}`).set(ctx.H).send({ assigneeId: people.lead.id });
  assert.equal(re.status, 200);
  const bad = await people.manager.agent.patch(`/api/tasks/${id}`).set(ctx.H).send({ assigneeId: people.empB.id });
  assert.equal(bad.status, 403);
  const detail = await people.manager.agent.get(`/api/tasks/${id}`).expect(200);
  const actions = detail.body.activity.map((a) => a.action);
  assert.ok(actions.includes('created') && actions.includes('status_changed') && actions.includes('reassigned'));
  const c = await people.lead.agent.post(`/api/tasks/${id}/comments`).set(ctx.H).send({ content: 'Done, see link', evidenceUrl: 'https://example.com/proof' });
  assert.equal(c.status, 201);
  assert.equal((await people.lead.agent.post(`/api/tasks/${id}/comments`).set(ctx.H).send({ content: 'x', evidenceUrl: 'javascript:alert(1)' })).status, 400);
});

test('tenant isolation: Company B cannot read or touch Company A data, and vice versa', async () => {
  const t = await mk(A.agent, { assigneeId: people.emp.id });
  const id = t.body.task.id;
  assert.equal((await B.agent.get(`/api/tasks/${id}`)).status, 404);
  assert.equal((await B.agent.patch(`/api/tasks/${id}`).set(ctx.H).send({ title: 'pwned task' })).status, 404);
  assert.equal((await B.agent.patch(`/api/tasks/${id}/status`).set(ctx.H).send({ status: 'completed' })).status, 404);
  assert.equal((await B.agent.post(`/api/tasks/${id}/comments`).set(ctx.H).send({ content: 'hi' })).status, 404);
  assert.equal((await B.agent.get('/api/tasks')).body.items.every((x) => x.title !== 'Task title'), true);
  assert.equal((await B.agent.patch(`/api/employees/${people.emp.id}`).set(ctx.H).send({ name: 'Renamed' })).status, 404);
  assert.equal((await B.agent.post(`/api/employees/${people.emp.id}/deactivate`).set(ctx.H)).status, 404);
  assert.equal((await B.agent.post('/api/tasks').set(ctx.H).send({ title: 'Cross tenant', assigneeId: people.emp.id })).status, 403);
  const listB = await B.agent.get('/api/employees').expect(200);
  assert.ok(listB.body.items.every((u) => !u.email.endsWith('@a.test')));
  const dashB = await B.agent.get('/api/dashboard').expect(200);
  assert.equal(dashB.body.team.total, 0);
  assert.equal((await A.agent.get('/api/company')).body.company.gstin !== (await B.agent.get('/api/company')).body.company.gstin, true);
});

test('deactivation: blocks login immediately, moves reports up, other tenants cannot do it', async () => {
  const d = await A.agent.post(`/api/employees/${people.lead.id}/deactivate`).set(ctx.H);
  assert.equal(d.status, 200);
  assert.equal((await people.lead.agent.get('/api/auth/me')).status, 401);
  assert.equal((await ctx.api().post('/api/auth/login').set(ctx.H).send({ email: 'l@a.test', password: 'Passw0rd!x' })).status, 403);
  const eve = await User.findById(people.emp.id);
  assert.equal(String(eve.managerId), people.manager.id);
  assert.equal((await A.agent.post(`/api/employees/${(await User.findOne({ email: 'admin@a.test' }))._id}/deactivate`).set(ctx.H)).status, 400);
});

test('invalid ObjectId and operator-injection payloads are rejected', async () => {
  assert.equal((await A.agent.get('/api/tasks/not-an-id')).status, 400);
  const inj = await ctx.api().post('/api/auth/login').set(ctx.H).send({ email: { $ne: null }, password: { $ne: null } });
  assert.equal(inj.status, 400);
});
