'use strict';

const path = require('node:path');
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

const smtp = {
  host: process.env.SMTP_HOST || '',
  port: numberOr(process.env.SMTP_PORT, 587),
  secure: bool(process.env.SMTP_SECURE, false),
  user: process.env.SMTP_USER || '',
  pass: process.env.SMTP_PASS || '',
  from: process.env.SMTP_FROM || 'Eduvise Global <no-reply@eduviseglobal.in>',
  notifyTo: process.env.NOTIFY_EMAIL || '',
  autoReply: bool(process.env.SMTP_AUTO_REPLY, false),
};

module.exports = {
  isProduction,
  port,
  siteUrl: (process.env.SITE_URL || `http://localhost:${port}`).replace(/\/+$/, ''),
  cookieSecure: bool(process.env.COOKIE_SECURE, isProduction),
  trustProxy: process.env.TRUST_PROXY || (isProduction ? '1' : ''),
  databasePath: path.resolve(
    __dirname,
    '..',
    process.env.DATABASE_PATH || path.join('data', 'eduvise.sqlite'),
  ),
  whatsappNumber: (process.env.WHATSAPP_NUMBER || '919394448338').replace(/[^\d]/g, ''),
  googlePlacesKey: process.env.GOOGLE_PLACES_API_KEY || '',
  googlePlaceId: process.env.GOOGLE_PLACE_ID || '',
  supabase: {
    url: (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, ''),
    publishableKey: (process.env.SUPABASE_PUBLISHABLE_KEY || '').trim(),
    secretKey: (process.env.SUPABASE_SECRET_KEY || '').trim(),
    jwksUrl: (process.env.SUPABASE_JWKS_URL || '').trim(),
    storageBucket: (process.env.SUPABASE_STORAGE_BUCKET || 'media').trim() || 'media',
    configured: Boolean(
      (process.env.SUPABASE_URL || '').trim() &&
      (process.env.SUPABASE_PUBLISHABLE_KEY || '').trim(),
    ),
    adminKeyConfigured: Boolean(
      (process.env.SUPABASE_SECRET_KEY || '').trim() &&
      !(process.env.SUPABASE_SECRET_KEY || '').includes('•'),
    ),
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
