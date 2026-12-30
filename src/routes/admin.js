'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const config = require('../config');
const { TYPES, STATUSES, typeLabel, typeShort, fieldsFor } = require('../enquiry-types');
const { buildWhatsAppUrl } = require('../whatsapp');
const { KINDS, listCatalog: listSqliteCatalog } = require('../catalog');
const sqliteDb = require('../db');
const cms = require('../cms');
const {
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
} = require('../supabase');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: config.loginRateLimit.windowMs,
  limit: config.loginRateLimit.limit,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: (req, res) => {
    const csrf = getOrCreateCsrfToken(req, res);
    res.status(429).render('admin/login', {
      title: 'Admin Sign In',
      csrf,
      error: 'Too many sign-in attempts. Please wait a few minutes and try again.',
      email: String(req.body?.email || '').trim(),
      status: getSupabaseStatus(),
    });
  },
});

const REASON_MESSAGES = {
  config: 'Supabase environment variables are incomplete. Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in .env.',
  schema: 'Database tables are not set up yet. Run supabase/migrations/001_admin_schema.sql in your Supabase SQL Editor.',
  unauthorized: 'This account does not have active admin access. Add it to public.admin_profiles in Supabase.',
  auth: 'Your session expired or could not be verified. Please sign in again.',
};

function formatDate(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return String(value);
  }
}

function csvCell(value) {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.set('X-Robots-Tag', 'noindex, nofollow');
  res.locals.typeLabel = typeLabel;
  res.locals.typeShort = typeShort;
  res.locals.fieldsFor = fieldsFor;
  res.locals.TYPES = TYPES;
  res.locals.STATUSES = STATUSES;
  res.locals.KINDS = KINDS;
  res.locals.formatDate = formatDate;
  next();
});

/* ------------------------------------------------------------------ */
/* Protected Bearer-token API endpoint (@supabase/server verifyAuth)  */
/* ------------------------------------------------------------------ */

router.get('/api/me', async (req, res) => {
  const authHeader = String(req.headers.authorization || '');
  if (!/^Bearer\s+/i.test(authHeader)) {
    return res.status(401).json({
      ok: false,
      code: 'MISSING_CREDENTIALS',
      message: 'Valid Supabase Bearer JWT required.',
    });
  }

  if (!config.supabase.configured) {
    return res.status(503).json({
      ok: false,
      code: 'SUPABASE_NOT_CONFIGURED',
      message: 'Supabase environment variables are not configured.',
    });
  }

  let auth;
  let error;
  try {
    ({ data: auth, error } = await verifyBearerRequest(req));
  } catch (err) {
    return res.status(401).json({
      ok: false,
      code: 'INVALID_JWT',
      message: err.message || 'Valid Supabase Bearer JWT required.',
    });
  }
  if (error || !auth?.userClaims?.id) {
    return res.status(error?.status || 401).json({
      ok: false,
      code: error?.code || 'UNAUTHORIZED',
      message: error?.message || 'Valid Supabase Bearer JWT required.',
    });
  }

  let supabase;
  try {
    supabase = createUserClient(auth.token);
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message });
  }

  const { profile, error: profileError } = await loadAdminProfile(supabase, auth.userClaims.id);
  if (profileError || !profile || !profile.is_active) {
    return res.status(403).json({
      ok: false,
      code: 'FORBIDDEN',
      message: 'Admin profile not found or inactive.',
    });
  }

  return res.json({
    ok: true,
    authMode: auth.authMode,
    admin: {
      id: profile.id,
      email: profile.email,
      fullName: profile.full_name,
      role: profile.role,
    },
  });
});

/* ------------------------------------------------------------------ */
/* Protected CMS & Media JSON APIs (Cookie+CSRF OR Bearer JWT)        */
/* ------------------------------------------------------------------ */

function verifyCsrfIfCookieAuth(req, res, next) {
  if (/^Bearer\s+/i.test(String(req.headers.authorization || ''))) {
    return next();
  }
  const cookies = parseCookies(req.headers.cookie);
  const expected = cookies.sb_csrf;
  const provided = req.body?._csrf || req.get('x-csrf-token');
  if (!expected || !provided || !safeEqual(expected, provided)) {
    return res.status(403).json({
      ok: false,
      code: 'CSRF_INVALID',
      message: 'Missing or invalid CSRF token. Reload the editor and try again.',
    });
  }
  return next();
}

async function syncSectionToSupabase(admin, record) {
  try {
    const client = admin.supabaseAdmin || admin.supabase;
    if (!client) return;
    const { error } = await client.from('site_content').upsert({
      section_key: record.key,
      data: record.data,
      visible: record.visible,
      updated_by: admin.id,
    });
    if (error) {
      console.warn(`[cms-sync] Failed to sync section "${record.key}" to Supabase:`, error.message);
    }
  } catch (err) {
    console.warn(`[cms-sync] Exception syncing section "${record.key}" to Supabase:`, err.message);
  }
}

async function deleteSectionFromSupabase(admin, sectionKey) {
  try {
    const client = admin.supabaseAdmin || admin.supabase;
    if (!client) return;
    const { error } = await client.from('site_content').delete().eq('section_key', sectionKey);
    if (error) {
      console.warn(`[cms-sync] Failed to delete section "${sectionKey}" from Supabase:`, error.message);
    }
  } catch (err) {
    console.warn(`[cms-sync] Exception deleting section "${sectionKey}" from Supabase:`, err.message);
  }
}

async function uploadMediaToSupabase(admin, media, buffer) {
  const client = admin.supabaseAdmin || admin.supabase;
  if (!client || !config.supabase.configured) return null;

  const bucket = config.supabase.storageBucket || 'media';
  const objectPath = `uploads/${media.filename}`;

  const { error: uploadError } = await client.storage
    .from(bucket)
    .upload(objectPath, buffer, {
      contentType: media.mimeType,
      upsert: true,
      cacheControl: '31536000',
    });

  if (uploadError) {
    console.warn(
      `[media-storage] Supabase Storage upload to bucket "${bucket}" failed (run 004_storage_bucket.sql?):`,
      uploadError.message,
    );
    return null;
  }

  const { data: pub } = client.storage.from(bucket).getPublicUrl(objectPath);
  const publicUrl = pub?.publicUrl || '';
  if (!publicUrl) return null;

  const { error: metaError } = await client.from('media_assets').upsert({
    filename: media.filename,
    url: publicUrl,
    mime_type: media.mimeType,
    size_bytes: media.sizeBytes,
    folder: 'uploads',
    uploaded_by: admin.id,
  }, { onConflict: 'filename' });

  if (metaError) {
    console.warn('[media-storage] Could not save metadata to public.media_assets:', metaError.message);
  }

  return publicUrl;
}

async function deleteMediaFromSupabase(admin, filename) {
  const client = admin.supabaseAdmin || admin.supabase;
  if (!client || !config.supabase.configured) return false;

  const bucket = config.supabase.storageBucket || 'media';
  let removed = false;

  const { error: storageErr } = await client.storage.from(bucket).remove([`uploads/${filename}`]);
  if (storageErr) {
    console.warn(`[media-storage] Could not remove "${filename}" from Supabase Storage:`, storageErr.message);
  } else {
    removed = true;
  }

  const { error: dbErr } = await client.from('media_assets').delete().eq('filename', filename);
  if (dbErr) {
    console.warn(`[media-storage] Could not remove "${filename}" from public.media_assets:`, dbErr.message);
  }

  return removed;
}

router.get('/api/pages', requireAdminApi, (req, res) => {
  return res.json({ ok: true, sections: cms.listSectionsSummary() });
});

router.get('/api/pages/:section', requireAdminApi, (req, res) => {
  const record = cms.getSectionRecord(String(req.params.section || ''));
  if (!record) return res.status(404).json({ ok: false, message: 'Section not found.' });
  return res.json({ ok: true, record });
});

router.put('/api/pages/:section', requireAdminApi, verifyCsrfIfCookieAuth, async (req, res) => {
  try {
    const record = cms.saveSection(String(req.params.section || ''), req.body, req.admin.email, { merge: false });
    await syncSectionToSupabase(req.admin, record);
    await logAudit(req.admin, 'cms.update', 'site_content', record.key, { visible: record.visible });
    return res.json({ ok: true, record });
  } catch (err) {
    return res.status(400).json({ ok: false, message: err.message });
  }
});

router.patch('/api/pages/:section', requireAdminApi, verifyCsrfIfCookieAuth, async (req, res) => {
  try {
    const record = cms.saveSection(String(req.params.section || ''), req.body, req.admin.email, { merge: true });
    await syncSectionToSupabase(req.admin, record);
    await logAudit(req.admin, 'cms.patch', 'site_content', record.key, { visible: record.visible });
    return res.json({ ok: true, record });
  } catch (err) {
    return res.status(400).json({ ok: false, message: err.message });
  }
});

router.post('/api/pages/:section/reset', requireAdminApi, verifyCsrfIfCookieAuth, async (req, res) => {
  try {
    const record = cms.resetSection(String(req.params.section || ''));
    await deleteSectionFromSupabase(req.admin, record.key);
    await logAudit(req.admin, 'cms.reset', 'site_content', record.key);
    return res.json({ ok: true, record });
  } catch (err) {
    return res.status(400).json({ ok: false, message: err.message });
  }
});

router.get('/api/media', requireAdminApi, async (req, res) => {
  const local = cms.listMedia();
  const seen = new Set(local.map((m) => m.filename));
  const client = req.admin?.supabaseAdmin || req.admin?.supabase;
  if (client && config.supabase.configured) {
    try {
      const { data: remote, error } = await client
        .from('media_assets')
        .select('filename, url, folder, size_bytes, created_at')
        .order('created_at', { ascending: false });
      if (!error && Array.isArray(remote)) {
        const remoteItems = remote
          .filter((r) => r.filename && r.url && !seen.has(r.filename))
          .map((r) => ({
            filename: r.filename,
            url: r.url,
            folder: r.folder || 'uploads',
            sizeBytes: Number(r.size_bytes) || 0,
            modifiedAt: r.created_at || new Date().toISOString(),
            source: 'upload',
            storage: 'supabase',
          }));
        return res.json({ ok: true, media: [...remoteItems, ...local] });
      }
    } catch (err) {
      console.warn('[media] Could not list Supabase media_assets:', err.message);
    }
  }
  return res.json({ ok: true, media: local });
});

router.post('/api/media/upload', requireAdminApi, verifyCsrfIfCookieAuth, async (req, res) => {
  try {
    const media = cms.saveUploadedImage({
      filename: req.body?.filename,
      dataUrl: req.body?.dataUrl,
    });
    const blob = cms.getMediaBlob(media.filename);
    if (blob && config.supabase.configured) {
      const remoteUrl = await uploadMediaToSupabase(req.admin, media, blob.data);
      if (remoteUrl) {
        media.url = remoteUrl;
        media.storage = 'supabase';
      }
    }
    await logAudit(req.admin, 'media.upload', 'media_asset', media.filename, {
      url: media.url,
      sizeBytes: media.sizeBytes,
      storage: media.storage,
    });
    return res.status(201).json({ ok: true, media });
  } catch (err) {
    return res.status(400).json({ ok: false, message: err.message });
  }
});

router.delete('/api/media/:filename', requireAdminApi, verifyCsrfIfCookieAuth, async (req, res) => {
  try {
    const filename = String(req.params.filename || '');
    const deletedLocal = cms.deleteUploadedImage(filename);
    const deletedRemote = await deleteMediaFromSupabase(req.admin, filename);
    if (!deletedLocal && !deletedRemote) {
      return res.status(404).json({ ok: false, message: 'Uploaded image not found.' });
    }
    await logAudit(req.admin, 'media.delete', 'media_asset', filename);
    return res.json({ ok: true, deleted: filename });
  } catch (err) {
    return res.status(400).json({ ok: false, message: err.message });
  }
});

router.get('/api/health-check', requireAdminApi, (req, res) => {
  return res.json(cms.runContentHealthCheck());
});

/* ------------------------------------------------------------------ */
/* Login / Logout                                                     */
/* ------------------------------------------------------------------ */

router.get('/login', async (req, res) => {
  const status = getSupabaseStatus();
  const cookies = parseCookies(req.headers.cookie);

  if (status.configured && cookies.sb_access_token) {
    const auth = await verifyAccessToken(cookies.sb_access_token);
    if (!auth.error && auth.data?.userClaims?.id) {
      try {
        const supabase = createUserClient(cookies.sb_access_token);
        const { profile } = await loadAdminProfile(supabase, auth.data.userClaims.id);
        if (profile?.is_active) return res.redirect('/admin');
      } catch {
        // Fall through to login form.
      }
    }
  }

  const reason = String(req.query.reason || '');
  const csrf = getOrCreateCsrfToken(req, res);
  return res.render('admin/login', {
    title: 'Admin Sign In',
    csrf,
    error: REASON_MESSAGES[reason] || '',
    email: '',
    status,
  });
});

router.post('/login', loginLimiter, verifyCsrf, async (req, res) => {
  const status = getSupabaseStatus();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const csrf = getOrCreateCsrfToken(req, res);

  if (!status.configured) {
    return res.status(503).render('admin/login', {
      title: 'Admin Sign In',
      csrf,
      error: REASON_MESSAGES.config,
      email,
      status,
    });
  }

  if (!email || !password) {
    return res.status(400).render('admin/login', {
      title: 'Admin Sign In',
      csrf,
      error: 'Enter both your email address and password.',
      email,
      status,
    });
  }

  try {
    const client = createAnonClient();
    const { data, error } = await client.auth.signInWithPassword({ email, password });

    if (error || !data?.session?.access_token) {
      return res.status(401).render('admin/login', {
        title: 'Admin Sign In',
        csrf,
        error: 'Invalid email or password.',
        email,
        status,
      });
    }

    const verified = await verifyAccessToken(data.session.access_token);
    if (verified.error || !verified.data?.userClaims?.id) {
      return res.status(401).render('admin/login', {
        title: 'Admin Sign In',
        csrf,
        error: `Could not verify session token: ${verified.error?.message || 'Unknown error.'}`,
        email,
        status,
      });
    }

    const userClient = createUserClient(data.session.access_token);
    const { profile, error: profileError } = await loadAdminProfile(
      userClient,
      verified.data.userClaims.id,
    );

    if (profileError) {
      const msg = isTableMissingError(profileError)
        ? REASON_MESSAGES.schema
        : `Admin profile lookup failed: ${profileError.message}`;
      return res.status(503).render('admin/login', {
        title: 'Admin Sign In',
        csrf,
        error: msg,
        email,
        status,
      });
    }

    if (!profile || !profile.is_active) {
      return res.status(403).render('admin/login', {
        title: 'Admin Sign In',
        csrf,
        error: REASON_MESSAGES.unauthorized,
        email,
        status,
      });
    }

    setAuthCookies(res, data.session);

    await userClient
      .from('admin_profiles')
      .update({ last_login_at: new Date().toISOString() })
      .eq('id', profile.id);

    await logAudit(
      {
        id: profile.id,
        email: profile.email,
        supabase: userClient,
        supabaseAdmin: getAdminClient(),
      },
      'admin.login',
      'admin_profile',
      profile.id,
    );

    return res.redirect('/admin');
  } catch (err) {
    console.error('[admin-login]', err.message);
    return res.status(502).render('admin/login', {
      title: 'Admin Sign In',
      csrf,
      error: 'Unable to reach Supabase Auth right now. Check your network and SUPABASE_URL.',
      email,
      status,
    });
  }
});

router.post('/logout', verifyCsrf, async (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  if (config.supabase.configured && cookies.sb_access_token) {
    try {
      const client = createUserClient(cookies.sb_access_token);
      await client.auth.signOut({ scope: 'local' });
    } catch {
      // Ignore sign-out errors while clearing cookies.
    }
  }
  clearAuthCookies(res);
  return res.redirect('/admin/login');
});

/* ------------------------------------------------------------------ */
/* Protected Admin Dashboard                                          */
/* ------------------------------------------------------------------ */

router.use(requireAdmin);

router.get('/', async (req, res) => {
  const csrf = getOrCreateCsrfToken(req, res);
  const filters = {
    type: TYPES[req.query.type] ? String(req.query.type) : '',
    status: STATUSES[req.query.status] ? String(req.query.status) : '',
    q: String(req.query.q || '').trim().slice(0, 120),
  };
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = 25;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = req.admin.supabase
    .from('enquiries')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (filters.type) query = query.eq('type', filters.type);
  if (filters.status) query = query.eq('status', filters.status);
  if (filters.q) {
    const safeQ = filters.q.replace(/[%_,()]/g, '');
    if (safeQ) {
      query = query.or(
        `name.ilike.%${safeQ}%,email.ilike.%${safeQ}%,phone.ilike.%${safeQ}%,subject.ilike.%${safeQ}%`,
      );
    }
  }

  const [{ data: rows, count, error }, { data: allStatuses }, { count: catalogCount }] =
    await Promise.all([
      query,
      req.admin.supabase.from('enquiries').select('status'),
      req.admin.supabase.from('catalog_items').select('id', { count: 'exact', head: true }),
    ]);

  const statusCounts = { new: 0, contacted: 0, closed: 0, spam: 0 };
  for (const row of allStatuses || []) {
    if (statusCounts[row.status] !== undefined) statusCounts[row.status] += 1;
  }
  const totalAll = Object.values(statusCounts).reduce((sum, n) => sum + n, 0);

  let enquiries = rows || [];
  let dataSource = 'supabase';
  let warning = error ? error.message : '';

  // Optional read-only visibility into legacy local SQLite rows if Supabase table is empty/error.
  const localCount = sqliteDb.countEnquiries();
  if (!error && totalAll === 0 && localCount > 0 && !filters.type && !filters.status && !filters.q) {
    warning = `Supabase enquiries table is empty. ${localCount} legacy enquiries exist in local SQLite.`;
  }

  const totalPages = Math.max(1, Math.ceil((count || 0) / pageSize));

  return res.render('admin/dashboard', {
    title: 'Admin Dashboard',
    activeNav: 'enquiries',
    csrf,
    enquiries,
    totalMatching: count || 0,
    totalAll,
    statusCounts,
    catalogCount: catalogCount || 0,
    localCount,
    filters,
    page,
    totalPages,
    dataSource,
    warning,
    saved: req.query.saved === '1',
  });
});

router.get('/export.csv', async (req, res) => {
  let query = req.admin.supabase
    .from('enquiries')
    .select('*')
    .order('created_at', { ascending: false });

  if (TYPES[req.query.type]) query = query.eq('type', String(req.query.type));
  if (STATUSES[req.query.status]) query = query.eq('status', String(req.query.status));

  const { data: rows, error } = await query;
  if (error) return res.status(500).send(`Export failed: ${error.message}`);

  const header = ['ID', 'Date', 'Type', 'Status', 'Name', 'Email', 'Phone', 'Subject', 'Notes', 'Payload'];
  const lines = [
    header.map(csvCell).join(','),
    ...(rows || []).map((row) =>
      [
        row.id,
        row.created_at,
        typeLabel(row.type),
        STATUSES[row.status] || row.status,
        row.name,
        row.email,
        row.phone || '',
        row.subject,
        row.notes || '',
        JSON.stringify(row.payload || {}),
      ]
        .map(csvCell)
        .join(','),
    ),
  ];

  await logAudit(req.admin, 'enquiries.export_csv', 'enquiry', '', { count: (rows || []).length });

  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', 'attachment; filename="eduvise-enquiries.csv"');
  return res.send(lines.join('\r\n'));
});

router.get('/enquiries/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(404).render('error', { title: 'Not found', status: 404, message: 'Enquiry not found.' });
  }

  const { data: enquiry, error } = await req.admin.supabase
    .from('enquiries')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error || !enquiry) {
    return res.status(404).render('error', { title: 'Not found', status: 404, message: 'Enquiry not found.' });
  }

  const csrf = getOrCreateCsrfToken(req, res);
  const whatsappUrl = buildWhatsAppUrl(enquiry.type, enquiry.payload || {});

  return res.render('admin/enquiry', {
    title: `Enquiry #${enquiry.id}`,
    activeNav: 'enquiries',
    csrf,
    enquiry,
    whatsappUrl,
    saved: req.query.saved === '1',
    error: req.query.error ? String(req.query.error) : '',
  });
});

router.post('/enquiries/:id', verifyCsrf, async (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status || '');
  const notes = String(req.body?.notes || '').trim().slice(0, 4000);

  if (!Number.isInteger(id) || id < 1) {
    return res.redirect('/admin');
  }
  if (!STATUSES[status]) {
    return res.redirect(`/admin/enquiries/${id}?error=Invalid+status`);
  }

  const { error } = await req.admin.supabase
    .from('enquiries')
    .update({ status, notes })
    .eq('id', id);

  if (error) {
    return res.redirect(`/admin/enquiries/${id}?error=${encodeURIComponent(error.message)}`);
  }

  await logAudit(req.admin, 'enquiry.update', 'enquiry', id, { status });
  return res.redirect(`/admin/enquiries/${id}?saved=1`);
});

/* ------------------------------------------------------------------ */
/* Catalog Management                                                 */
/* ------------------------------------------------------------------ */

router.get('/catalog', async (req, res) => {
  const csrf = getOrCreateCsrfToken(req, res);
  const kindFilter = KINDS.includes(req.query.kind) ? String(req.query.kind) : '';
  const editId = Number(req.query.edit) || 0;

  let query = req.admin.supabase
    .from('catalog_items')
    .select('*')
    .order('kind')
    .order('country')
    .order('name');

  if (kindFilter) query = query.eq('kind', kindFilter);

  const { data: items, error } = await query;
  const editing = editId ? (items || []).find((item) => item.id === editId) || null : null;

  return res.render('admin/catalog', {
    title: 'Directory Catalog',
    activeNav: 'catalog',
    csrf,
    items: items || [],
    editing,
    kindFilter,
    localCatalogCount: listSqliteCatalog().length,
    error: error ? error.message : String(req.query.error || ''),
    saved: req.query.saved === '1',
  });
});

router.post('/catalog', verifyCsrf, async (req, res) => {
  const id = Number(req.body?.id) || 0;
  const kind = String(req.body?.kind || '').trim();
  const name = String(req.body?.name || '').trim().slice(0, 500);
  const rawBudget = String(req.body?.budget || '').trim();

  if (!KINDS.includes(kind) || !name) {
    return res.redirect('/admin/catalog?error=Choose+a+type+and+enter+a+name.');
  }

  if (rawBudget && !/^\d+$/.test(rawBudget)) {
    return res.redirect('/admin/catalog?error=Budget+must+be+a+whole+number+in+INR.');
  }

  const record = {
    kind,
    name,
    country: String(req.body?.country || '').trim().slice(0, 200),
    state: String(req.body?.state || '').trim().slice(0, 200),
    university: String(req.body?.university || '').trim().slice(0, 300),
    course: String(req.body?.course || '').trim().slice(0, 300),
    eligibility: String(req.body?.eligibility || '').trim().slice(0, 500),
    fees: String(req.body?.fees || '').trim().slice(0, 500),
    budget: rawBudget ? Number(rawBudget) : null,
    funding: String(req.body?.funding || '').trim().slice(0, 300),
    amount: String(req.body?.amount || '').trim().slice(0, 300),
    included: String(req.body?.included || '').trim().slice(0, 500),
    source: String(req.body?.source || '').trim().slice(0, 300),
    requirements: String(req.body?.requirements || '').trim().slice(0, 500),
    details: String(req.body?.details || '').trim().slice(0, 2000),
  };

  if (id > 0) {
    const { error } = await req.admin.supabase
      .from('catalog_items')
      .update(record)
      .eq('id', id);
    if (error) return res.redirect(`/admin/catalog?error=${encodeURIComponent(error.message)}`);
    await logAudit(req.admin, 'catalog.update', 'catalog_item', id, { kind, name });
  } else {
    const { data, error } = await req.admin.supabase
      .from('catalog_items')
      .insert(record)
      .select('id')
      .single();
    if (error) return res.redirect(`/admin/catalog?error=${encodeURIComponent(error.message)}`);
    await logAudit(req.admin, 'catalog.create', 'catalog_item', data?.id || '', { kind, name });
  }

  return res.redirect('/admin/catalog?saved=1');
});

router.post('/catalog/:id/delete', verifyCsrf, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.redirect('/admin/catalog');

  const { error } = await req.admin.supabase.from('catalog_items').delete().eq('id', id);
  if (error) return res.redirect(`/admin/catalog?error=${encodeURIComponent(error.message)}`);

  await logAudit(req.admin, 'catalog.delete', 'catalog_item', id);
  return res.redirect('/admin/catalog?saved=1');
});

/* ------------------------------------------------------------------ */
/* Website Pages & CMS Editor                                         */
/* ------------------------------------------------------------------ */

router.get('/pages', (req, res) => {
  const csrf = getOrCreateCsrfToken(req, res);
  const health = cms.runContentHealthCheck();
  return res.render('admin/pages', {
    title: 'Website Pages & Sections',
    activeNav: 'pages',
    csrf,
    sections: health.sections,
    health,
  });
});

router.get('/pages/:section', (req, res) => {
  const record = cms.getSectionRecord(String(req.params.section || ''));
  if (!record) {
    return res.status(404).render('error', {
      title: 'Section not found',
      status: 404,
      message: 'That website section does not exist.',
    });
  }
  const csrf = getOrCreateCsrfToken(req, res);
  return res.render('admin/page-editor', {
    title: `Edit: ${record.label}`,
    activeNav: 'pages',
    csrf,
    record,
  });
});

router.get('/media', (req, res) => {
  const csrf = getOrCreateCsrfToken(req, res);
  const media = cms.listMedia();
  const folders = [...new Set(media.map((m) => m.folder))].sort();
  return res.render('admin/media', {
    title: 'Media Library',
    activeNav: 'media',
    csrf,
    media,
    folders,
  });
});

/* ------------------------------------------------------------------ */
/* Audit Log                                                          */
/* ------------------------------------------------------------------ */

router.get('/audit', async (req, res) => {
  const csrf = getOrCreateCsrfToken(req, res);
  const { data: logs, error } = await req.admin.supabase
    .from('admin_audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  return res.render('admin/audit', {
    title: 'Audit Log',
    activeNav: 'audit',
    csrf,
    logs: logs || [],
    error: error ? error.message : '',
  });
});

module.exports = router;
