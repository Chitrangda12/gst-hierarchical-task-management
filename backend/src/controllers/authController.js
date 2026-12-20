const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Company = require('../models/Company');
const GstLookup = require('../models/GstLookup');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const { randomToken, sha256 } = require('../utils/crypto');
const { issueSession, clearSession } = require('../middleware/auth');
const { sendMail } = require('../services/mailer');
const env = require('../config/env');

const hash = (p) => bcrypt.hash(p, 12);
const userWithCompany = async (user) => {
  const company = await Company.findById(user.companyId);
  return { user: user.toSafeJSON(), company };
};

// Creates company + admin ONLY from a verified, unexpired, single-use GST lookup produced by the server itself.
exports.registerCompany = asyncHandler(async (req, res) => {
  const { lookupRef, owner } = req.body;
  // Atomically claim the lookup so it can only be used once.
  const lookup = await GstLookup.findOneAndUpdate(
    { ref: lookupRef, status: 'verified', expiresAt: { $gt: new Date() } },
    { status: 'consumed' }, { new: true }
  );
  if (!lookup) throw new AppError(410, 'LOOKUP_INVALID', 'This GST verification has expired or was already used. Please verify the GSTIN again.');

  const release = () => GstLookup.updateOne({ _id: lookup._id }, { status: 'verified' });
  try {
    if (await User.exists({ email: owner.email })) throw new AppError(409, 'DUPLICATE', 'That email is already registered.');
    if (await Company.exists({ gstin: lookup.gstin })) throw new AppError(409, 'GSTIN_REGISTERED', 'A workspace already exists for this GSTIN.');
    const d = lookup.data;
    const company = await Company.create({
      gstin: d.gstin, legalName: d.legalName, tradeName: d.tradeName, address: d.address, gstStatus: d.status,
      registrationDate: d.registrationDate, constitution: d.constitution, taxpayerType: d.taxpayerType,
      stateJurisdiction: d.stateJurisdiction,
      gstVerification: { verified: true, source: lookup.source, lookedUpAt: lookup.fetchedAt, lookupId: lookup._id },
    });
    let admin;
    try {
      admin = await User.create({ companyId: company._id, name: owner.name, email: owner.email, passwordHash: await hash(owner.password), role: 'admin', status: 'active' });
    } catch (e) { await Company.deleteOne({ _id: company._id }); throw e; }
    company.ownerId = admin._id; await company.save();
    issueSession(res, admin);
    res.status(201).json(await userWithCompany(admin));
  } catch (e) { await release(); throw e; }
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = user && user.passwordHash && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
  if (!user.active) throw new AppError(403, 'ACCOUNT_DEACTIVATED', 'This account has been deactivated. Contact your admin.');
  if (user.status !== 'active') throw new AppError(403, 'INVITE_PENDING', 'Accept your invitation first using the link you were sent.');
  user.lastLoginAt = new Date(); await user.save();
  issueSession(res, user);
  res.json(await userWithCompany(user));
});

exports.logout = (req, res) => { clearSession(res); res.json({ ok: true }); };
exports.me = asyncHandler(async (req, res) => res.json(await userWithCompany(req.user)));

exports.forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (user && user.active && user.status === 'active') {
    const token = randomToken(32);
    user.resetTokenHash = sha256(token); user.resetExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();
    await sendMail({ to: user.email, subject: 'Reset your password', text: `Reset your password (valid for 1 hour):\n${env.clientUrl}/reset-password?token=${token}` });
  }
  // Same answer whether or not the account exists (prevents account enumeration).
  res.json({ message: 'If that email is registered, a reset link has been sent.' });
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ resetTokenHash: sha256(req.body.token), resetExpires: { $gt: new Date() } }).select('+resetTokenHash +resetExpires');
  if (!user) throw new AppError(400, 'TOKEN_INVALID', 'This reset link is invalid or has expired.');
  user.passwordHash = await hash(req.body.password);
  user.sessionVersion = (user.sessionVersion || 0) + 1; // revoke sessions created before the reset
  user.resetTokenHash = undefined; user.resetExpires = undefined;
  await user.save();
  res.json({ message: 'Password updated. You can now sign in.' });
});

exports.acceptInvite = asyncHandler(async (req, res) => {
  const user = await User.findOne({ inviteTokenHash: sha256(req.body.token), inviteExpires: { $gt: new Date() }, status: 'invited' }).select('+inviteTokenHash +inviteExpires');
  if (!user) throw new AppError(400, 'TOKEN_INVALID', 'This invitation is invalid or has expired. Ask your admin to resend it.');
  user.passwordHash = await hash(req.body.password); user.status = 'active';
  user.inviteTokenHash = undefined; user.inviteExpires = undefined; user.lastLoginAt = new Date();
  await user.save();
  issueSession(res, user);
  res.json(await userWithCompany(user));
});
