const { Schema, model } = require('mongoose');

const commentSchema = new Schema({
  companyId: { type: Schema.Types.ObjectId, required: true, index: true },
  taskId: { type: Schema.Types.ObjectId, ref: 'Task', required: true, index: true },
  authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  content: { type: String, required: true, maxlength: 2000 },
  evidenceUrl: { type: String, default: '' }, // link to evidence (file uploads are not implemented)
  createdAt: { type: Date, default: Date.now },
});
module.exports = model('Comment', commentSchema);
