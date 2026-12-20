const { Schema, model } = require('mongoose');

const STATUSES = ['todo', 'in_progress', 'submitted', 'completed'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

const taskSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: '', maxlength: 5000 },
    creatorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assigneeId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: { type: String, enum: STATUSES, default: 'todo' },
    priority: { type: String, enum: PRIORITIES, default: 'medium' },
    dueDate: { type: Date, default: null },
    submittedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);
taskSchema.index({ companyId: 1, assigneeId: 1, status: 1 });
taskSchema.index({ companyId: 1, dueDate: 1 });

module.exports = model('Task', taskSchema);
module.exports.STATUSES = STATUSES;
module.exports.PRIORITIES = PRIORITIES;
