const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const { RANK, descendantIds } = require('../services/permissions');
const { randomToken, sha256 } = require('../utils/crypto');
const { sendMail } = require('../services/mailer');
const env = require('../config/env');

// A reporting manager must exist in the SAME company, be active, and outrank the employee.
async function checkManager(companyId, role, managerId) {
  if (!managerId) return null; // null = reports directly to the company admin
  const m = await User.findOne({ _id: managerId, companyId });
  if (!m || !m.active) throw new AppError(400, 'BAD_MANAGER', 'Reporting manager was not found in your company.');
  if (RANK[m.role] <= RANK[role]) throw new AppError(400, 'BAD_HIERARCHY', `A ${role.replace('_', ' ')} must report to someone with a higher role.`);
  return m._id;
}

async function sendInvite(user, company) {
  const token = randomToken(32);
  user.inviteTokenHash = sha256(token);
  user.inviteExpires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await user.save();
  const link = `${env.clientUrl}/accept-invite?token=${token}`;
  const emailSent = await sendMail({ to: user.email, subject: 'You have been invited to the task workspace', text: `You were added as ${user.role.replace('_', ' ')}. Set your password (valid 7 days):\n${link}` });
  return { inviteLink: link, emailSent };
}

exports.list = asyncHandler(async (req, res) => {
  const filter = { companyId: req.user.companyId };
  if (req.user.role !== 'admin') {
    const ids = await descendantIds(req.user.companyId, req.user._id);
    filter._id = { $in: [req.user._id, ...ids] };
  }
  const users = await User.find(filter).sort({ name: 1 });
  res.json({ items: users.map((u) => u.toSafeJSON()) });
});

exports.create = asyncHandler(async (req, res) => {
  const { name, email, role, department } = req.body;
  if (await User.exists({ email })) throw new AppError(409, 'DUPLICATE', 'That email is already registered.');
  const managerId = await checkManager(req.user.companyId, role, req.body.managerId);
  const user = await User.create({ companyId: req.user.companyId, name, email, role, department, managerId, status: 'invited' });
  const invite = await sendInvite(user);
  res.status(201).json({ employee: user.toSafeJSON(), ...invite });
});

async function loadTarget(req) {
  const target = await User.findOne({ _id: req.params.id, companyId: req.user.companyId }); // company-scoped → other tenants get 404
  if (!target) throw new AppError(404, 'NOT_FOUND', 'Employee not found.');
  return target;
}

exports.update = asyncHandler(async (req, res) => {
  const target = await loadTarget(req);
  const { name, role, managerId, department } = req.body;
  if (target.role === 'admin' && (role !== undefined || managerId !== undefined)) throw new AppError(400, 'ADMIN_LOCKED', 'The company admin\'s role and reporting line cannot be changed.');

  const newRole = role || target.role;
  const newManager = managerId !== undefined ? managerId : target.managerId;
  if (target.role !== 'admin') {
    await checkManager(req.user.companyId, newRole, newManager);
    // Prevent a reporting cycle (e.g. moving a manager under one of their own reports).
    if (newManager && String(newManager) === String(target._id)) {
      throw new AppError(400, 'HIERARCHY_CYCLE', 'An employee cannot report to themselves.');
    }
    if (newManager) {
      const descendants = await descendantIds(req.user.companyId, target._id);
      if (descendants.includes(String(newManager))) {
        throw new AppError(400, 'HIERARCHY_CYCLE', 'An employee cannot report to someone in their own reporting tree.');
      }
    }
    if (role && role !== target.role) {
      // Validate the entire subtree, not only direct reports: a role change must
      // preserve every manager > report rank relationship below this employee.
      const descendants = await descendantIds(req.user.companyId, target._id);
      const reports = descendants.length ? await User.find({ companyId: req.user.companyId, _id: { $in: descendants } }).select('role managerId') : [];
      if (reports.some((r) => RANK[r.role] >= RANK[newRole])) {
        throw new AppError(400, 'HAS_REPORTS', 'This person has reports who would no longer be below them. Move those reports first.');
      }
    }
    target.role = newRole;
    target.managerId = newManager || null;
  }
  if (name !== undefined) target.name = name;
  if (department !== undefined) target.department = department;
  await target.save();
  res.json({ employee: target.toSafeJSON() });
});

exports.deactivate = asyncHandler(async (req, res) => {
  const target = await loadTarget(req);
  if (target.role === 'admin') throw new AppError(400, 'ADMIN_LOCKED', 'The company admin cannot be deactivated.');
  target.active = false;
  await target.save();
  // Direct reports move up one level so nobody is left outside the tree.
  await User.updateMany({ companyId: req.user.companyId, managerId: target._id }, { managerId: target.managerId || null });
  res.json({ employee: target.toSafeJSON() });
});

exports.reactivate = asyncHandler(async (req, res) => {
  const target = await loadTarget(req);
  target.active = true;
  if (target.managerId) {
    const m = await User.findOne({ _id: target.managerId, companyId: req.user.companyId });
    if (!m || !m.active) target.managerId = null;
  }
  await target.save();
  res.json({ employee: target.toSafeJSON() });
});

exports.resendInvite = asyncHandler(async (req, res) => {
  const target = await loadTarget(req);
  if (target.status !== 'invited') throw new AppError(400, 'NOT_PENDING', 'This person has already accepted their invitation.');
  res.json(await sendInvite(target));
});
