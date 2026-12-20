// All hierarchy / permission rules live here so they can be explained (and tested) in one place.
const mongoose = require('mongoose');
const User = require('../models/User');

const RANK = { employee: 1, team_lead: 2, manager: 3, admin: 4 };
const ASSIGNER_ROLES = ['admin', 'manager', 'team_lead'];
const toId = (v) => String(v && v._id ? v._id : v);

/** Everyone below `userId` in the reporting tree (direct + indirect), scoped to one company. */
async function descendantIds(companyId, userId) {
  const found = new Set();
  let frontier = [toId(userId)];
  while (frontier.length) {
    const kids = await User.find({ companyId, managerId: { $in: frontier } }).select('_id').lean();
    frontier = [];
    for (const k of kids) {
      const id = String(k._id);
      if (!found.has(id)) { found.add(id); frontier.push(id); }
    }
  }
  return [...found];
}

/** May `actor` give work to `assignee`?  admin: anyone in company · manager/team lead: self + downstream. */
async function canAssignTo(actor, assignee) {
  if (!ASSIGNER_ROLES.includes(actor.role)) return false;
  if (!assignee || !assignee.active || toId(assignee.companyId) !== toId(actor.companyId)) return false;
  if (actor.role === 'admin') return true;
  if (toId(assignee._id) === toId(actor._id)) return true;
  return (await descendantIds(actor.companyId, actor._id)).includes(toId(assignee._id));
}

/** May `actor` edit / reassign / reopen this task? */
async function canManageTask(actor, task) {
  if (toId(task.companyId) !== toId(actor.companyId)) return false;
  if (actor.role === 'admin') return true;
  if (!ASSIGNER_ROLES.includes(actor.role)) return false;
  if (toId(task.creatorId) === toId(actor._id)) return true;
  return (await descendantIds(actor.companyId, actor._id)).includes(toId(task.assigneeId));
}

/** Mongo filter for the tasks `user` is allowed to see: own company + (created by me | assigned within my scope). */
async function visibleTaskFilter(user) {
  const base = { companyId: user.companyId };
  if (user.role === 'admin') return base;
  const scope = [toId(user._id), ...(await descendantIds(user.companyId, user._id))];
  return { ...base, $or: [{ creatorId: user._id }, { assigneeId: { $in: scope } }] };
}

const oid = (id) => new mongoose.Types.ObjectId(String(id));

module.exports = { RANK, ASSIGNER_ROLES, descendantIds, canAssignTo, canManageTask, visibleTaskFilter, toId, oid };
