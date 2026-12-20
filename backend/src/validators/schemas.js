const { z } = require('zod');
const { validateGstin } = require('../utils/gstin');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id').transform((s) => s.toLowerCase());
const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(254);
const password = z.string().min(8, 'Use at least 8 characters').max(128)
  .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), 'Include at least one letter and one number');
const name = z.string().trim().min(2, 'Enter a name').max(100);
const gstin = z.string().trim().toUpperCase().superRefine((v, ctx) => {
  const r = validateGstin(v);
  if (!r.valid) ctx.addIssue({ code: 'custom', message: r.reason });
});
const optionalDate = z.union([z.string().datetime({ offset: true }), z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.null()])
  .transform((v) => (v ? new Date(v) : null)).refine((d) => d === null || !Number.isNaN(d.getTime()), 'Invalid date');

const roleAssignable = z.enum(['manager', 'team_lead', 'employee']);
const status = z.enum(['todo', 'in_progress', 'submitted', 'completed']);
const priority = z.enum(['low', 'medium', 'high', 'urgent']);

module.exports = {
  idParam: z.object({ id: objectId }),
  gstCaptcha: z.object({ gstin }),
  gstLookup: z.object({ lookupRef: z.string().min(10).max(100), captcha: z.string().trim().min(3).max(12) }),
  registerCompany: z.object({
    lookupRef: z.string().min(10).max(100),
    confirm: z.literal(true, { errorMap: () => ({ message: 'You must confirm the GST details to create the workspace' }) }),
    owner: z.object({ name, email, password }),
  }),
  login: z.object({ email, password: z.string().min(1).max(128) }),
  forgot: z.object({ email }),
  reset: z.object({ token: z.string().min(20).max(200), password }),
  acceptInvite: z.object({ token: z.string().min(20).max(200), password }),
  createEmployee: z.object({
    name, email, role: roleAssignable,
    managerId: objectId.nullable().optional(),
    department: z.string().trim().max(80).optional().default(''),
  }),
  updateEmployee: z.object({
    name: name.optional(), role: roleAssignable.optional(),
    managerId: objectId.nullable().optional(), department: z.string().trim().max(80).optional(),
  }).refine((o) => Object.keys(o).length > 0, 'Nothing to update'),
  updateCompany: z.object({ displayName: z.string().trim().max(120) }),
  createTask: z.object({
    title: z.string().trim().min(3, 'Enter a title (3+ characters)').max(160),
    description: z.string().trim().max(5000).optional().default(''),
    assigneeId: objectId, priority: priority.optional().default('medium'),
    dueDate: optionalDate.optional().default(null),
  }),
  updateTask: z.object({
    title: z.string().trim().min(3).max(160).optional(),
    description: z.string().trim().max(5000).optional(),
    assigneeId: objectId.optional(), priority: priority.optional(), dueDate: optionalDate.optional(),
  }).refine((o) => Object.keys(o).length > 0, 'Nothing to update'),
  taskStatus: z.object({ status }),
  comment: z.object({
    content: z.string().trim().min(1, 'Write a comment').max(2000),
    evidenceUrl: z.string().trim().max(500).url().refine((u) => /^https?:\/\//i.test(u), 'Use an http(s) link').optional().or(z.literal('')),
  }),
  listTasks: z.object({
    view: z.enum(['all', 'assigned', 'created', 'team', 'overdue']).optional().default('all'),
    status: status.optional(), priority: priority.optional(), assigneeId: objectId.optional(),
    q: z.string().trim().max(100).optional(),
    sort: z.enum(['createdAt', 'updatedAt', 'dueDate', 'title']).optional().default('createdAt'),
    order: z.enum(['asc', 'desc']).optional().default('desc'),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(50).optional().default(15),
  }),
};
