const { Schema, model } = require('mongoose');

const notificationSchema = new Schema({
  companyId: { type: Schema.Types.ObjectId, required: true, index: true },
  recipientId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, required: true },
  message: { type: String, required: true },
  taskId: { type: Schema.Types.ObjectId, ref: 'Task' },
  read: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});
module.exports = model('Notification', notificationSchema);
