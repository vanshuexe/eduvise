'use strict';

const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const config = require('./config');
const totp = require('./totp');

// A valid bcrypt hash used to equalise timing when the email does not match.
const DUMMY_HASH = '$2b$12$.A6flXFydiofRDwsWoAnAO7tTX1rhbcCjFHUR8dehmAASpe6cOUWy';

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest();
}

function safeEqual(a, b) {
  const left = sha256(a);
  const right = sha256(b);
  return crypto.timingSafeEqual(left, right);
}

async function verifyCredentials(email, password) {
  const emailMatches = safeEqual(
    String(email || '').trim().toLowerCase(),
    config.admin.email || 'not-configured@invalid',
  );
  const hash = config.admin.configured ? config.admin.passwordHash : DUMMY_HASH;
  const passwordMatches = await bcrypt.compare(String(password || ''), hash);

  return config.admin.configured && emailMatches && passwordMatches;
}

function verifyTwoFactor(code) {
  if (!config.admin.configured) return false;
  return totp.verify(code, config.admin.totpSecret, 1);
}

function csrfToken(req) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  return req.session.csrfToken;
}

function verifyCsrf(req, res, next) {
  const provided = req.body?._csrf;
  const expected = req.session?.csrfToken;

  if (
    typeof provided !== 'string' ||
    typeof expected !== 'string' ||
    !safeEqual(provided, expected)
  ) {
    const error = new Error('Your session expired or the form was invalid. Please try again.');
    error.status = 403;
    return next(error);
  }
  return next();
}

function requireAdmin(req, res, next) {
  if (req.session?.admin) return next();
  return res.redirect('/admin/login');
}

function requirePendingTwoFactor(req, res, next) {
  if (req.session?.pending2fa && Date.now() - req.session.pending2faAt < 10 * 60 * 1000) {
    return next();
  }
  if (req.session) {
    delete req.session.pending2fa;
    delete req.session.pending2faAt;
  }
  return res.redirect('/admin/login');
}

function exposeCsrf(req, res, next) {
  res.locals.csrfToken = csrfToken(req);
  next();
}

module.exports = {
  verifyCredentials,
  verifyTwoFactor,
  csrfToken,
  verifyCsrf,
  requireAdmin,
  requirePendingTwoFactor,
  exposeCsrf,
};
