'use strict';

const crypto = require('node:crypto');
const { fromSupabaseUrl } = require('@supabase/server');
const {
  verifyAuth,
  verifyCredentials,
  createContextClient,
  createAdminClient,
  resolveEnv,
} = require('@supabase/server/core');
const config = require('./config');

const COOKIE_ACCESS = 'sb_access_token';
const COOKIE_REFRESH = 'sb_refresh_token';
const COOKIE_CSRF = 'sb_csrf';

function parseCookies(header) {
  const cookies = {};
  if (!header) return cookies;
  for (const part of String(header).split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

function cookieOptions(maxAgeMs) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    path: '/admin',
    ...(maxAgeMs !== undefined ? { maxAge: maxAgeMs } : {}),
  };
}

function setAuthCookies(res, session) {
  const accessMaxAge = (Number(session.expires_in) || 3600) * 1000;
  res.cookie(COOKIE_ACCESS, session.access_token, cookieOptions(accessMaxAge));
  if (session.refresh_token) {
    res.cookie(COOKIE_REFRESH, session.refresh_token, cookieOptions(30 * 24 * 60 * 60 * 1000));
  }
}

function clearAuthCookies(res) {
  const opts = { httpOnly: true, sameSite: 'lax', secure: config.cookieSecure, path: '/admin' };
  res.clearCookie(COOKIE_ACCESS, opts);
  res.clearCookie(COOKIE_REFRESH, opts);
}

function getOrCreateCsrfToken(req, res) {
  const cookies = parseCookies(req.headers.cookie);
  let token = cookies[COOKIE_CSRF];
  if (!token || token.length < 32) {
    token = crypto.randomBytes(32).toString('hex');
    res.cookie(COOKIE_CSRF, token, cookieOptions(8 * 60 * 60 * 1000));
  }
  return token;
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a || ''));
  const bufB = Buffer.from(String(b || ''));
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyCsrf(req, res, next) {
  const cookies = parseCookies(req.headers.cookie);
  const expected = cookies[COOKIE_CSRF];
  const provided = req.body?._csrf || req.get('x-csrf-token');
  if (!expected || !provided || !safeEqual(expected, provided)) {
    return res.status(403).render('error', {
      title: 'Session check failed',
      status: 403,
      message: 'Your form token expired or was missing. Please go back, reload, and try again.',
    });
  }
  return next();
}

function issuerOption() {
  if (!config.supabase.url) return undefined;
  return fromSupabaseUrl(config.supabase.url);
}

function getSupabaseStatus() {
  const { data: env, error } = resolveEnv();
  return {
    configured: config.supabase.configured && !error,
    adminKeyConfigured: config.supabase.adminKeyConfigured,
    jwksConfigured: Boolean(env?.jwks || env?.jwksUrl || config.supabase.jwksUrl),
    url: config.supabase.url,
    error: error ? error.message : null,
  };
}

function createAnonClient() {
  return createContextClient();
}

function createUserClient(token) {
  return createContextClient({ auth: { token } });
}

function getAdminClient() {
  if (!config.supabase.adminKeyConfigured) return null;
  try {
    return createAdminClient();
  } catch {
    return null;
  }
}

async function verifyAccessToken(token) {
  if (!token) {
    return { data: null, error: { status: 401, code: 'MISSING_CREDENTIALS', message: 'Not signed in.' } };
  }
  const issuer = issuerOption();
  return verifyCredentials(
    { token, apikey: null },
    { auth: 'user', ...(issuer ? { issuer } : {}) },
  );
}

async function verifyBearerRequest(req) {
  const headers = new Headers();
  if (req.headers.authorization) headers.set('authorization', req.headers.authorization);
  if (req.headers.apikey) headers.set('apikey', req.headers.apikey);
  const url = `${req.protocol}://${req.get('host')}${req.originalUrl}`;
  const webRequest = new Request(url, { method: req.method, headers });
  const issuer = issuerOption();
  return verifyAuth(webRequest, { auth: 'user', ...(issuer ? { issuer } : {}) });
}

function isTableMissingError(error) {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table')
  );
}

async function loadAdminProfile(supabase, userId) {
  const { data, error } = await supabase
    .from('admin_profiles')
    .select('id, email, full_name, role, is_active, last_login_at')
    .eq('id', userId)
    .maybeSingle();
  return { profile: data, error };
}

async function logAudit(admin, action, entityType = '', entityId = '', metadata = {}) {
  try {
    const client = admin.supabaseAdmin || admin.supabase;
    if (!client) return;
    await client.from('admin_audit_logs').insert({
      admin_id: admin.id,
      admin_email: admin.email || '',
      action,
      entity_type: entityType,
      entity_id: String(entityId ?? ''),
      metadata,
    });
  } catch (err) {
    console.warn('[admin-audit] Could not record audit log:', err.message);
  }
}

async function refreshSession(refreshToken) {
  if (!refreshToken || !config.supabase.configured) return null;
  try {
    const client = createAnonClient();
    const { data, error } = await client.auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data?.session?.access_token) return null;
    return data.session;
  } catch {
    return null;
  }
}

async function requireAdmin(req, res, next) {
  if (!config.supabase.configured) {
    return res.redirect('/admin/login');
  }

  const cookies = parseCookies(req.headers.cookie);
  let token = cookies[COOKIE_ACCESS] || '';
  const refreshToken = cookies[COOKIE_REFRESH] || '';

  let authResult = await verifyAccessToken(token);

  if (authResult.error && refreshToken) {
    const refreshed = await refreshSession(refreshToken);
    if (refreshed) {
      token = refreshed.access_token;
      setAuthCookies(res, refreshed);
      authResult = await verifyAccessToken(token);
    }
  }

  if (authResult.error || !authResult.data?.userClaims?.id) {
    clearAuthCookies(res);
    return res.redirect('/admin/login');
  }

  const claims = authResult.data.userClaims;
  let supabase;
  try {
    supabase = createUserClient(token);
  } catch (err) {
    console.error('[admin] Failed to create Supabase context client:', err.message);
    return res.redirect('/admin/login?reason=config');
  }

  const { profile, error: profileError } = await loadAdminProfile(supabase, claims.id);

  if (profileError) {
    if (isTableMissingError(profileError)) {
      clearAuthCookies(res);
      return res.redirect('/admin/login?reason=schema');
    }
    console.error('[admin] Profile lookup failed:', profileError.message);
    clearAuthCookies(res);
    return res.redirect('/admin/login?reason=auth');
  }

  if (!profile || !profile.is_active) {
    clearAuthCookies(res);
    return res.redirect('/admin/login?reason=unauthorized');
  }

  req.admin = {
    id: profile.id,
    email: profile.email || claims.email || '',
    fullName: profile.full_name || profile.email || 'Admin',
    role: profile.role || 'admin',
    lastLoginAt: profile.last_login_at,
    token,
    claims,
    supabase,
    supabaseAdmin: getAdminClient(),
  };

  res.locals.admin = {
    id: req.admin.id,
    email: req.admin.email,
    fullName: req.admin.fullName,
    role: req.admin.role,
    adminKeyConfigured: config.supabase.adminKeyConfigured,
  };

  return next();
}

async function requireAdminApi(req, res, next) {
  let token = '';
  const authHeader = String(req.headers.authorization || '');
  if (/^Bearer\s+/i.test(authHeader)) {
    token = authHeader.replace(/^Bearer\s+/i, '').trim();
  } else {
    const cookies = parseCookies(req.headers.cookie);
    token = cookies[COOKIE_ACCESS] || '';
    const refreshToken = cookies[COOKIE_REFRESH] || '';
    if (!token && refreshToken && config.supabase.configured) {
      const refreshed = await refreshSession(refreshToken);
      if (refreshed) {
        token = refreshed.access_token;
        setAuthCookies(res, refreshed);
      }
    }
  }

  if (!token) {
    return res.status(401).json({
      ok: false,
      code: 'MISSING_CREDENTIALS',
      message: 'Authentication required. Sign in at /admin/login or send a Bearer JWT.',
    });
  }

  if (!config.supabase.configured) {
    return res.status(503).json({
      ok: false,
      code: 'SUPABASE_NOT_CONFIGURED',
      message: 'Supabase environment variables are not configured.',
    });
  }

  const authResult = await verifyAccessToken(token);
  if (authResult.error || !authResult.data?.userClaims?.id) {
    return res.status(authResult.error?.status || 401).json({
      ok: false,
      code: authResult.error?.code || 'INVALID_JWT',
      message: authResult.error?.message || 'Invalid or expired access token.',
    });
  }

  let supabase;
  try {
    supabase = createUserClient(token);
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message });
  }

  const { profile, error: profileError } = await loadAdminProfile(supabase, authResult.data.userClaims.id);
  if (profileError) {
    return res.status(isTableMissingError(profileError) ? 503 : 403).json({
      ok: false,
      code: isTableMissingError(profileError) ? 'SCHEMA_MISSING' : 'FORBIDDEN',
      message: profileError.message,
    });
  }

  if (!profile || !profile.is_active) {
    return res.status(403).json({
      ok: false,
      code: 'FORBIDDEN',
      message: 'This account does not have active admin access.',
    });
  }

  req.admin = {
    id: profile.id,
    email: profile.email || authResult.data.userClaims.email || '',
    fullName: profile.full_name || profile.email || 'Admin',
    role: profile.role || 'admin',
    token,
    claims: authResult.data.userClaims,
    supabase,
    supabaseAdmin: getAdminClient(),
  };

  return next();
}

module.exports = {
  COOKIE_ACCESS,
  COOKIE_REFRESH,
  COOKIE_CSRF,
  parseCookies,
  setAuthCookies,
  clearAuthCookies,
  getOrCreateCsrfToken,
  safeEqual,
  verifyCsrf,
  getSupabaseStatus,
  createAnonClient,
  createUserClient,
  getAdminClient,
  verifyAccessToken,
  verifyBearerRequest,
  isTableMissingError,
  loadAdminProfile,
  logAudit,
  requireAdmin,
  requireAdminApi,
};
