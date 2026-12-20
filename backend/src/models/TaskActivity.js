const { Schema, model } = require('mongoose');

const taskActivitySchema = new Schema({
  companyId: { type: Schema.Types.ObjectId, required: true, index: true },
  taskId: { type: Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
  actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true }, // created | updated | status_changed | reassigned | commented
  field: { type: String, default: '' },
  previousValue: { type: String, default: '' },
  newValue: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
});
module.exports = model('TaskActivity', taskActivitySchema);
