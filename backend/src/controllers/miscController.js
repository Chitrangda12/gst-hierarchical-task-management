const Company = require('../models/Company');
const Notification = require('../models/Notification');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

exports.getCompany = asyncHandler(async (req, res) => res.json({ company: await Company.findById(req.user.companyId) }));
exports.updateCompany = asyncHandler(async (req, res) => {
  // Only the display name is editable – GST-sourced fields stay exactly as returned by the lookup.
  const company = await Company.findByIdAndUpdate(req.user.companyId, { displayName: req.body.displayName }, { new: true });
  res.json({ company });
});

exports.listNotifications = asyncHandler(async (req, res) => {
  const filter = { companyId: req.user.companyId, recipientId: req.user._id };
  const [items, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(30),
    Notification.countDocuments({ ...filter, read: false }),
  ]);
  res.json({ items, unread });
});
exports.markRead = asyncHandler(async (req, res) => {
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, companyId: req.user.companyId, recipientId: req.user._id }, { read: true });
  if (!n) throw new AppError(404, 'NOT_FOUND', 'Notification not found.');
  res.json({ ok: true });
});
exports.markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ companyId: req.user.companyId, recipientId: req.user._id, read: false }, { read: true });
  res.json({ ok: true });
});
