const Task = require('../models/Task');
const User = require('../models/User');
const TaskActivity = require('../models/TaskActivity');
const Comment = require('../models/Comment');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const P = require('../services/permissions');
const { notify } = require('../services/notify');

const POPULATE = [{ path: 'creatorId', select: 'name email role' }, { path: 'assigneeId', select: 'name email role active' }];
const dto = (t) => {
  const o = t.toObject();
  const { creatorId, assigneeId, ...rest } = o;
  return { ...rest, id: o._id, creator: creatorId, assignee: assigneeId, overdue: Boolean(o.dueDate && o.status !== 'completed' && o.dueDate < new Date()) };
};
const log = (req, task, action, field = '', previousValue = '', newValue = '') =>
  TaskActivity.create({ companyId: task.companyId, taskId: task._id, actorId: req.user._id, action, field, previousValue: String(previousValue ?? ''), newValue: String(newValue ?? '') });

// A task is "visible" only if it is in the caller's company AND created by them / assigned within their scope.
async function getVisibleTask(user, id) {
  const task = await Task.findOne({ _id: id, ...(await P.visibleTaskFilter(user)) }).populate(POPULATE);
  if (!task) throw new AppError(404, 'NOT_FOUND', 'Task not found.'); // 404 (not 403) so IDs of other tenants are not confirmed
  return task;
}
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

exports.list = asyncHandler(async (req, res) => {
  const { view, status, priority, assigneeId, q, sort, order, page, limit } = req.query;
  const and = [await P.visibleTaskFilter(req.user)];
  if (view === 'assigned') and.push({ assigneeId: req.user._id });
  if (view === 'created') and.push({ creatorId: req.user._id });
  if (view === 'team') and.push({ assigneeId: { $in: await P.descendantIds(req.user.companyId, req.user._id) } });
  if (view === 'overdue') and.push({ dueDate: { $lt: new Date() }, status: { $ne: 'completed' } });
  if (status) and.push({ status });
  if (priority) and.push({ priority });
  if (assigneeId) and.push({ assigneeId });
  if (q) and.push({ title: { $regex: escapeRegex(q), $options: 'i' } });
  const filter = { $and: and };
  const [items, total] = await Promise.all([
    Task.find(filter).sort({ [sort]: order === 'asc' ? 1 : -1, _id: -1 }).skip((page - 1) * limit).limit(limit).populate(POPULATE),
    Task.countDocuments(filter),
  ]);
  res.json({ items: items.map(dto), total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});


exports.exportCsv = asyncHandler(async (req, res) => {
  const { view, status, priority, assigneeId, q } = req.query;
  const and = [await P.visibleTaskFilter(req.user)];
  if (view === 'assigned') and.push({ assigneeId: req.user._id });
  if (view === 'created') and.push({ creatorId: req.user._id });
  if (view === 'team') and.push({ assigneeId: { $in: await P.descendantIds(req.user.companyId, req.user._id) } });
  if (view === 'overdue') and.push({ dueDate: { $lt: new Date() }, status: { $ne: 'completed' } });
  if (status) and.push({ status });
  if (priority) and.push({ priority });
  if (assigneeId) and.push({ assigneeId });
  if (q) and.push({ title: { $regex: escapeRegex(q), $options: 'i' } });

  const tasks = await Task.find({ $and: and }).sort({ dueDate: 1, createdAt: -1 }).populate(POPULATE).lean();
  const cell = (value) => {
    const text = String(value ?? '').replace(/"/g, '""');
    return /[",\r\n]/.test(text) ? `"${text}"` : text;
  };
  const rows = [
    ['Task', 'Description', 'Creator', 'Assignee', 'Status', 'Priority', 'Due date', 'Created'],
    ...tasks.map((t) => [
      t.title, t.description, t.creatorId?.name, t.assigneeId?.name, t.status, t.priority,
      t.dueDate ? new Date(t.dueDate).toISOString().slice(0, 10) : '',
      t.createdAt ? new Date(t.createdAt).toISOString().slice(0, 10) : '',
    ]),
  ];
  const csv = '\\uFEFF' + rows.map((row) => row.map(cell).join(',')).join('\\r\\n');
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', 'attachment; filename="tasks-export.csv"');
  res.send(csv);
});

exports.create = asyncHandler(async (req, res) => {
  if (!P.ASSIGNER_ROLES.includes(req.user.role)) throw new AppError(403, 'FORBIDDEN', 'Your role cannot create or assign tasks.');
  const { title, description, assigneeId, priority, dueDate } = req.body;
  const assignee = await User.findOne({ _id: assigneeId, companyId: req.user.companyId });
  if (!(await P.canAssignTo(req.user, assignee))) throw new AppError(403, 'OUT_OF_SCOPE', 'You can only assign tasks to people in your reporting tree.');
  const task = await Task.create({ companyId: req.user.companyId, title, description, creatorId: req.user._id, assigneeId, priority, dueDate });
  await log(req, task, 'created', 'assignee', '', assignee.name);
  if (String(assignee._id) !== String(req.user._id)) {
    await notify({ companyId: task.companyId, recipientId: assignee._id, type: 'task_assigned', message: `${req.user.name} assigned you "${task.title}"`, taskId: task._id });
  }
  res.status(201).json({ task: dto(await task.populate(POPULATE)) });
});

exports.get = asyncHandler(async (req, res) => {
  const task = await getVisibleTask(req.user, req.params.id);
  const manage = await P.canManageTask(req.user, task);
  const isAssignee = P.toId(task.assigneeId) === P.toId(req.user._id);
  const [activity, comments] = await Promise.all([
    TaskActivity.find({ taskId: task._id, companyId: task.companyId }).sort({ createdAt: -1 }).populate('actorId', 'name').lean(),
    Comment.find({ taskId: task._id, companyId: task.companyId }).sort({ createdAt: 1 }).populate('authorId', 'name').lean(),
  ]);
  res.json({
    task: dto(task), activity, comments,
    permissions: { canEdit: manage, canChangeStatus: manage || (isAssignee && task.status !== 'completed') },
  });
});

exports.update = asyncHandler(async (req, res) => {
  const task = await getVisibleTask(req.user, req.params.id);
  if (!(await P.canManageTask(req.user, task))) throw new AppError(403, 'FORBIDDEN', 'You cannot edit this task.');
  const b = req.body;
  const changes = [];
  for (const f of ['title', 'description', 'priority']) {
    if (b[f] !== undefined && b[f] !== task[f]) { changes.push({ action: 'updated', field: f, previousValue: task[f], newValue: b[f] }); task[f] = b[f]; }
  }
  if (b.dueDate !== undefined && String(task.dueDate) !== String(b.dueDate)) {
    changes.push({ action: 'updated', field: 'dueDate', previousValue: task.dueDate ? task.dueDate.toISOString() : '', newValue: b.dueDate ? b.dueDate.toISOString() : '' });
    task.dueDate = b.dueDate;
  }
  let nextAssignee = null;
  if (b.assigneeId !== undefined && b.assigneeId !== P.toId(task.assigneeId)) {
    nextAssignee = await User.findOne({ _id: b.assigneeId, companyId: req.user.companyId });
    if (!(await P.canAssignTo(req.user, nextAssignee))) throw new AppError(403, 'OUT_OF_SCOPE', 'You can only assign tasks to people in your reporting tree.');
    changes.push({ action: 'reassigned', field: 'assignee', previousValue: task.assigneeId.name, newValue: nextAssignee.name });
    task.assigneeId = nextAssignee._id;
  }
  await task.save();
  // Audit records follow the successful task write; never record a change before it commits.
  for (const change of changes) await log(req, task, change.action, change.field, change.previousValue, change.newValue);
  if (nextAssignee && P.toId(nextAssignee._id) !== P.toId(req.user._id)) {
    await notify({ companyId: task.companyId, recipientId: nextAssignee._id, type: 'task_assigned', message: `${req.user.name} assigned you "${task.title}"`, taskId: task._id });
  }
  res.json({ task: dto(await task.populate(POPULATE)) });
});

exports.setStatus = asyncHandler(async (req, res) => {
  const task = await getVisibleTask(req.user, req.params.id);
  const manage = await P.canManageTask(req.user, task);
  const isAssignee = P.toId(task.assigneeId) === P.toId(req.user._id);
  if (!manage && !isAssignee) throw new AppError(403, 'FORBIDDEN', 'You cannot change the status of this task.');
  if (!manage && task.status === 'completed') throw new AppError(403, 'FORBIDDEN', 'Only a manager can reopen a completed task.');
  const next = req.body.status;
  if (next === task.status) return res.json({ task: dto(task) });
  const previousStatus = task.status;
  task.status = next;
  task.submittedAt = next === 'submitted' ? new Date() : null;
  task.completedAt = next === 'completed' ? new Date() : null;
  await task.save();
  await log(req, task, 'status_changed', 'status', previousStatus, next);
  const creatorId = P.toId(task.creatorId);
  if (creatorId !== P.toId(req.user._id) && ['submitted', 'completed'].includes(next)) {
    await notify({ companyId: task.companyId, recipientId: creatorId, type: 'task_' + next, message: `${req.user.name} marked "${task.title}" as ${next}`, taskId: task._id });
  }
  res.json({ task: dto(task) });
});

exports.addComment = asyncHandler(async (req, res) => {
  const task = await getVisibleTask(req.user, req.params.id);
  const comment = await Comment.create({ companyId: task.companyId, taskId: task._id, authorId: req.user._id, content: req.body.content, evidenceUrl: req.body.evidenceUrl || '' });
  await log(req, task, 'commented');
  const others = new Set([P.toId(task.creatorId), P.toId(task.assigneeId)]);
  others.delete(P.toId(req.user._id));
  for (const id of others) await notify({ companyId: task.companyId, recipientId: id, type: 'comment', message: `${req.user.name} commented on "${task.title}"`, taskId: task._id });
  res.status(201).json({ comment: { ...comment.toObject(), authorId: { _id: req.user._id, name: req.user.name } } });
});
