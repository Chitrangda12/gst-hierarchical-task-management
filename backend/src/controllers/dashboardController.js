const Task = require('../models/Task');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const P = require('../services/permissions');

exports.summary = asyncHandler(async (req, res) => {
  const me = req.user;
  const now = new Date();
  const company = { companyId: me.companyId };
  const [assigned, created, overdue, inProgress, completed] = await Promise.all([
    Task.countDocuments({ ...company, assigneeId: me._id, status: { $ne: 'completed' } }),
    Task.countDocuments({ ...company, creatorId: me._id }),
    Task.countDocuments({ ...company, assigneeId: me._id, status: { $ne: 'completed' }, dueDate: { $lt: now } }),
    Task.countDocuments({ ...company, assigneeId: me._id, status: 'in_progress' }),
    Task.countDocuments({ ...company, assigneeId: me._id, status: 'completed' }),
  ]);
  const result = { mine: { assigned, created, overdue, inProgress, completed }, team: null };

  if (me.role !== 'employee') {
    const tasks = await Task.find(await P.visibleTaskFilter(me)).select('assigneeId status dueDate').lean();
    const by = new Map();
    const totals = { total: tasks.length, open: 0, overdue: 0, inProgress: 0, submitted: 0, completed: 0 };
    for (const t of tasks) {
      const isOverdue = t.status !== 'completed' && t.dueDate && t.dueDate < now;
      const w = by.get(String(t.assigneeId)) || { userId: String(t.assigneeId), open: 0, overdue: 0, submitted: 0, completed: 0 };
      if (t.status === 'completed') { totals.completed++; w.completed++; } else { totals.open++; w.open++; }
      if (t.status === 'in_progress') totals.inProgress++;
      if (t.status === 'submitted') { totals.submitted++; w.submitted++; }
      if (isOverdue) { totals.overdue++; w.overdue++; }
      by.set(w.userId, w);
    }
    const users = await User.find({ companyId: me.companyId, _id: { $in: [...by.keys()] } }).select('name role').lean();
    const names = new Map(users.map((u) => [String(u._id), u]));
    const workload = [...by.values()].map((w) => ({ ...w, name: names.get(w.userId)?.name || 'Unknown', role: names.get(w.userId)?.role })).sort((a, b) => b.open - a.open);
    result.team = { ...totals, progressPercent: totals.total ? Math.round((totals.completed / totals.total) * 100) : 0, workload };
  }
  res.json(result);
});
