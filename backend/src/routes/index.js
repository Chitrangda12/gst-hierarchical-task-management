const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const env = require('../config/env');
const { authenticate, requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');
const S = require('../validators/schemas');
const auth = require('../controllers/authController');
const gst = require('../controllers/gstController');
const emp = require('../controllers/employeeController');
const task = require('../controllers/taskController');
const dash = require('../controllers/dashboardController');
const misc = require('../controllers/miscController');

const limiter = (max) => rateLimit({
  windowMs: 15 * 60 * 1000, max, standardHeaders: true, legacyHeaders: false, skip: () => env.isTest,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many requests. Please wait a few minutes and try again.' } },
});
const authLimit = limiter(30);

router.get('/health', (req, res) => res.json({ ok: true }));

// ---- public: GST verification + company registration + auth ----
router.get('/gst/status', gst.status);
router.post('/gst/captcha', limiter(40), validate(S.gstCaptcha), gst.captcha);
router.post('/gst/lookup', limiter(40), validate(S.gstLookup), gst.lookup);
router.post('/auth/register-company', authLimit, validate(S.registerCompany), auth.registerCompany);
router.post('/auth/login', authLimit, validate(S.login), auth.login);
router.post('/auth/logout', auth.logout);
router.post('/auth/forgot-password', authLimit, validate(S.forgot), auth.forgotPassword);
router.post('/auth/reset-password', authLimit, validate(S.reset), auth.resetPassword);
router.post('/auth/accept-invite', authLimit, validate(S.acceptInvite), auth.acceptInvite);

// ---- everything below requires a signed-in user; req.user.companyId scopes every query ----
router.use(authenticate);
router.get('/auth/me', auth.me);

router.get('/company', misc.getCompany);
router.patch('/company', requireRole('admin'), validate(S.updateCompany), misc.updateCompany);

router.get('/employees', requireRole('admin', 'manager', 'team_lead'), emp.list);
router.post('/employees', requireRole('admin'), validate(S.createEmployee), emp.create);
router.patch('/employees/:id', requireRole('admin'), validate(S.idParam, 'params'), validate(S.updateEmployee), emp.update);
router.post('/employees/:id/deactivate', requireRole('admin'), validate(S.idParam, 'params'), emp.deactivate);
router.post('/employees/:id/reactivate', requireRole('admin'), validate(S.idParam, 'params'), emp.reactivate);
router.post('/employees/:id/resend-invite', requireRole('admin'), validate(S.idParam, 'params'), emp.resendInvite);

router.get('/tasks', validate(S.listTasks, 'query'), task.list);
router.get('/tasks/export.csv', task.exportCsv);
router.post('/tasks', validate(S.createTask), task.create); // role + scope checked in the controller
router.get('/tasks/:id', validate(S.idParam, 'params'), task.get);
router.patch('/tasks/:id', validate(S.idParam, 'params'), validate(S.updateTask), task.update);
router.patch('/tasks/:id/status', validate(S.idParam, 'params'), validate(S.taskStatus), task.setStatus);
router.post('/tasks/:id/comments', validate(S.idParam, 'params'), validate(S.comment), task.addComment);

router.get('/dashboard', dash.summary);
router.get('/notifications', misc.listNotifications);
router.post('/notifications/read-all', misc.markAllRead);
router.patch('/notifications/:id/read', validate(S.idParam, 'params'), misc.markRead);

module.exports = router;
