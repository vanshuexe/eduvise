'use strict';

const path = require('node:path');
const crypto = require('node:crypto');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env'), quiet: true });

const isProduction = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT || 3000);

function bool(value, fallback = false) {
  if (value === undefined) return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

function numberOr(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

// A persistent secret is strongly recommended. In development a stable
// fallback keeps sessions alive across `npm run dev` restarts.
const sessionSecret =
  process.env.SESSION_SECRET ||
  (isProduction
    ? crypto.randomBytes(48).toString('hex')
    : 'eduvise-local-development-secret-change-me');

if (!process.env.SESSION_SECRET) {
  console.warn(
    isProduction
      ? '[config] SESSION_SECRET is not set. Using a random secret; sessions will end on restart.'
      : '[config] SESSION_SECRET is not set. Using the development fallback.',
  );
}

const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const adminPasswordHash = (process.env.ADMIN_PASSWORD_HASH || '').trim();
const adminTotpSecret = (process.env.ADMIN_TOTP_SECRET || '').replace(/\s+/g, '').toUpperCase();

const smtp = {
  host: process.env.SMTP_HOST || '',
  port: numberOr(process.env.SMTP_PORT, 587),
  secure: bool(process.env.SMTP_SECURE, false),
  user: process.env.SMTP_USER || '',
  pass: process.env.SMTP_PASS || '',
  from: process.env.SMTP_FROM || 'Eduvise Global <no-reply@eduviseglobal.in>',
  notifyTo: process.env.NOTIFY_EMAIL || adminEmail,
  autoReply: bool(process.env.SMTP_AUTO_REPLY, false),
};

module.exports = {
  isProduction,
  port,
  siteUrl: (process.env.SITE_URL || `http://localhost:${port}`).replace(/\/+$/, ''),
  sessionSecret,
  sessionMaxAgeMs: numberOr(process.env.SESSION_MAX_AGE_HOURS, 8) * 60 * 60 * 1000,
  cookieSecure: bool(process.env.COOKIE_SECURE, isProduction),
  trustProxy: process.env.TRUST_PROXY || (isProduction ? '1' : ''),
  databasePath: path.resolve(
    __dirname,
    '..',
    process.env.DATABASE_PATH || path.join('data', 'eduvise.sqlite'),
  ),
  whatsappNumber: (process.env.WHATSAPP_NUMBER || '919707612678').replace(/[^\d]/g, ''),
  googlePlacesKey: process.env.GOOGLE_PLACES_API_KEY || '',
  googlePlaceId: process.env.GOOGLE_PLACE_ID || '',
  admin: {
    email: adminEmail,
    passwordHash: adminPasswordHash,
    totpSecret: adminTotpSecret,
    configured: Boolean(adminEmail && adminPasswordHash && adminTotpSecret),
  },
  smtp,
  enquiryRateLimit: {
    windowMs: numberOr(process.env.ENQUIRY_RATE_WINDOW_MINUTES, 15) * 60 * 1000,
    limit: numberOr(process.env.ENQUIRY_RATE_LIMIT, 10),
  },
  loginRateLimit: {
    windowMs: numberOr(process.env.LOGIN_RATE_WINDOW_MINUTES, 15) * 60 * 1000,
    limit: numberOr(process.env.LOGIN_RATE_LIMIT, 8),
  },
};
