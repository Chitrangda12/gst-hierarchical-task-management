const { Schema, model } = require('mongoose');

const ROLES = ['admin', 'manager', 'team_lead', 'employee'];

const userSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, select: false },
    // Incremented after password resets to revoke all previously issued JWT sessions.
    sessionVersion: { type: Number, default: 0, select: false },
    role: { type: String, enum: ROLES, required: true },
    managerId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true }, // null = reports to admin
    department: { type: String, trim: true, default: '', maxlength: 80 },
    active: { type: Boolean, default: true },
    status: { type: String, enum: ['invited', 'active'], default: 'active' },
    inviteTokenHash: { type: String, select: false },
    inviteExpires: { type: Date, select: false },
    resetTokenHash: { type: String, select: false },
    resetExpires: { type: Date, select: false },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id, companyId: this.companyId, name: this.name, email: this.email, role: this.role,
    managerId: this.managerId, department: this.department, active: this.active, status: this.status,
    createdAt: this.createdAt, lastLoginAt: this.lastLoginAt,
  };
};

module.exports = model('User', userSchema);
module.exports.ROLES = ROLES;
