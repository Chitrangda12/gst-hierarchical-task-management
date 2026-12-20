const Notification = require('../models/Notification');

async function notify({ companyId, recipientId, type, message, taskId }) {
  try { await Notification.create({ companyId, recipientId, type, message, taskId }); } catch (e) { /* notifications must never break the main flow */ }
}
module.exports = { notify };
