const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const COOKIE_NAME = 'gtm_token';

function cookieOptions() {
  return {
    httpOnly: true,
    secure: env.isProd || env.cookieSameSite === 'none',
    sameSite: env.cookieSameSite,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}
function issueSession(res, user) {
  const token = jwt.sign({ sub: String(user._id), sv: user.sessionVersion || 0 }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
  res.cookie(COOKIE_NAME, token, cookieOptions());
}
function clearSession(res) {
  res.clearCookie(COOKIE_NAME, { ...cookieOptions(), maxAge: undefined });
}

// Loads the user from the DB on EVERY request so deactivation / role changes apply immediately.
const authenticate = asyncHandler(async (req, res, next) => {
  const token = req.cookies && req.cookies[COOKIE_NAME];
  if (!token) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in to continue.');
  let payload;
  try { payload = jwt.verify(token, env.jwtSecret); } catch { throw new AppError(401, 'UNAUTHENTICATED', 'Your session has expired. Please sign in again.'); }
  const user = await User.findById(payload.sub).select('+sessionVersion');
  if (!user || !user.active || user.status !== 'active' || (payload.sv ?? 0) !== (user.sessionVersion || 0)) throw new AppError(401, 'UNAUTHENTICATED', 'Your session is no longer valid.');
  req.user = user; // req.user.companyId is the ONLY tenant id used by controllers
  next();
});

const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) return next(new AppError(403, 'FORBIDDEN', 'You do not have permission to do that.'));
  next();
};

// Cookie auth needs CSRF protection: state-changing requests must carry a custom header,
// which browsers will not attach to cross-site form posts and which forces a CORS pre-flight.
function csrfGuard(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('x-requested-by') !== 'gst-task-app') return next(new AppError(403, 'CSRF', 'Missing required request header.'));
  next();
}

module.exports = { authenticate, requireRole, csrfGuard, issueSession, clearSession, COOKIE_NAME };
