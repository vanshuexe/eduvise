'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const config = require('../config');
const {
  verifyCredentials,
  verifyTwoFactor,
  csrfToken,
  verifyCsrf,
  requireAdmin,
  requirePendingTwoFactor,
  exposeCsrf,
} = require('../auth');
const {
  listEnquiries,
  countEnquiries,
  getEnquiry,
  updateEnquiryStatus,
  allEnquiries,
  summary,
} = require('../db');
const { TYPES, STATUSES, typeLabel, fieldsFor } = require('../enquiry-types');
const { KINDS, listCatalog, getCatalogItem, saveCatalogItem, deleteCatalogItem } = require('../catalog');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: config.loginRateLimit.windowMs,
  limit: config.loginRateLimit.limit,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: 'Too many sign-in attempts. Please wait 15 minutes and try again.',
});

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.set('X-Robots-Tag', 'noindex, nofollow');
  next();
});
router.use(exposeCsrf);

function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => (error ? reject(error) : resolve()));
  });
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((error) => (error ? reject(error) : resolve()));
  });
}

function parseFilters(query) {
  const type = typeof query.type === 'string' && TYPES[query.type] ? query.type : '';
  const status = typeof query.status === 'string' && STATUSES[query.status] ? query.status : '';
  const q = typeof query.q === 'string' ? query.q.trim().slice(0, 120) : '';
  return { type, status, q };
}

function currentQuery(filters, extra = {}) {
  const params = new URLSearchParams();
  if (filters.type) params.set('type', filters.type);
  if (filters.status) params.set('status', filters.status);
  if (filters.q) params.set('q', filters.q);
  for (const [key, value] of Object.entries(extra)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

/* ------------------------------------------------------------------ */
/* Authentication                                                      */
/* ------------------------------------------------------------------ */

router.get('/login', (req, res) => {
  if (req.session?.admin) return res.redirect('/admin');
  res.render('admin/login', {
    title: 'Admin sign in',
    error: null,
    configured: config.admin.configured,
  });
});

router.post('/login', loginLimiter, verifyCsrf, async (req, res, next) => {
  const email = String(req.body?.email || '');
  const password = String(req.body?.password || '');

  try {
    const valid = await verifyCredentials(email, password);
    if (!valid) {
      return res.status(401).render('admin/login', {
        title: 'Admin sign in',
        error: 'The email or password is incorrect.',
        configured: config.admin.configured,
        email,
      });
    }

    await regenerateSession(req);
    req.session.pending2fa = true;
    req.session.pending2faAt = Date.now();
    req.session.adminEmail = config.admin.email;
    csrfToken(req);
    await saveSession(req);

    return res.redirect('/admin/2fa');
  } catch (error) {
    return next(error);
  }
});

router.get('/2fa', requirePendingTwoFactor, (req, res) => {
  res.render('admin/two-factor', {
    title: 'Two-factor verification',
    error: null,
  });
});

router.post(
  '/2fa',
  loginLimiter,
  requirePendingTwoFactor,
  verifyCsrf,
  async (req, res, next) => {
    const code = String(req.body?.code || '').replace(/\s+/g, '');

    try {
      if (!verifyTwoFactor(code)) {
        req.session.twoFactorAttempts = (req.session.twoFactorAttempts || 0) + 1;
        if (req.session.twoFactorAttempts >= 5) {
          return req.session.destroy(() => res.redirect('/admin/login'));
        }
        return res.status(401).render('admin/two-factor', {
          title: 'Two-factor verification',
          error: 'That code is not valid. Check your authenticator app and try again.',
        });
      }

      await regenerateSession(req);
      req.session.admin = {
        email: config.admin.email,
        authenticatedAt: new Date().toISOString(),
      };
      csrfToken(req);
      await saveSession(req);

      return res.redirect('/admin');
    } catch (error) {
      return next(error);
    }
  },
);

router.post('/logout', verifyCsrf, (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('eduvise.sid');
    res.redirect('/admin/login');
  });
});

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

router.get('/catalog', requireAdmin, (req, res) => {
  res.render('admin/catalog', { title: 'Directory', items: listCatalog(), kinds: KINDS, item: null, error: null });
});

router.get('/catalog/:id', requireAdmin, (req, res, next) => {
  const item = getCatalogItem(req.params.id);
  if (!item) return next(Object.assign(new Error('Directory entry not found.'), { status: 404 }));
  res.render('admin/catalog', { title: 'Edit directory entry', items: listCatalog(), kinds: KINDS, item, error: null });
});

router.post('/catalog', requireAdmin, verifyCsrf, (req, res) => {
  try {
    saveCatalogItem(req.body, req.body.id);
    res.redirect('/admin/catalog');
  } catch (error) {
    res.status(400).render('admin/catalog', { title: 'Directory', items: listCatalog(), kinds: KINDS, item: req.body, error: error.message });
  }
});

router.post('/catalog/:id/delete', requireAdmin, verifyCsrf, (req, res) => {
  deleteCatalogItem(req.params.id);
  res.redirect('/admin/catalog');
});

router.get('/', requireAdmin, (req, res) => {
  const filters = parseFilters(req.query);
  const perPage = 20;
  const total = countEnquiries(filters);
  const pages = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(Math.max(Number.parseInt(req.query.page, 10) || 1, 1), pages);

  const enquiries = listEnquiries(filters, {
    limit: perPage,
    offset: (page - 1) * perPage,
  });

  res.render('admin/dashboard', {
    title: 'Enquiries',
    enquiries,
    filters,
    summary: summary(),
    types: TYPES,
    statuses: STATUSES,
    typeLabel,
    pagination: {
      page,
      pages,
      total,
      perPage,
      from: total === 0 ? 0 : (page - 1) * perPage + 1,
      to: Math.min(page * perPage, total),
    },
    query: (extra) => currentQuery(filters, extra),
  });
});

router.get('/enquiries/:id', requireAdmin, (req, res, next) => {
  const enquiry = getEnquiry(req.params.id);
  if (!enquiry) {
    const error = new Error('That enquiry could not be found.');
    error.status = 404;
    return next(error);
  }

  res.render('admin/enquiry', {
    title: `Enquiry #${enquiry.id}`,
    enquiry,
    statuses: STATUSES,
    typeLabel,
    fields: fieldsFor(enquiry.type),
    updated: req.query.updated === '1',
  });
});

router.post('/enquiries/:id/status', requireAdmin, verifyCsrf, (req, res, next) => {
  const enquiry = getEnquiry(req.params.id);
  if (!enquiry) {
    const error = new Error('That enquiry could not be found.');
    error.status = 404;
    return next(error);
  }

  const status = String(req.body?.status || '');
  if (!STATUSES[status]) {
    const error = new Error('Invalid status.');
    error.status = 400;
    return next(error);
  }

  updateEnquiryStatus(enquiry.id, status);
  return res.redirect(`/admin/enquiries/${enquiry.id}?updated=1`);
});

router.get('/export.csv', requireAdmin, (req, res) => {
  const filters = parseFilters(req.query);
  const rows = allEnquiries(filters);

  const cell = (value) => {
    let text = String(value ?? '');
    // Prevent spreadsheet formula injection.
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };

  const header = ['ID', 'Received (IST)', 'Type', 'Status', 'Name', 'Email', 'Phone', 'Subject', 'Details'];
  const lines = [header.map(cell).join(',')];

  for (const row of rows) {
    const details = fieldsFor(row.type)
      .filter(([key]) => row.payload[key])
      .map(([key, label]) => `${label}: ${row.payload[key]}`)
      .join('\n');
    const received = new Date(row.created_at).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    lines.push(
      [
        row.id,
        received,
        typeLabel(row.type),
        STATUSES[row.status] || row.status,
        row.name,
        row.email,
        row.phone,
        row.subject,
        details,
      ]
        .map(cell)
        .join(','),
    );
  }

  const date = new Date().toISOString().slice(0, 10);
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="eduvise-enquiries-${date}.csv"`);
  res.send(`\uFEFF${lines.join('\r\n')}`);
});

module.exports = router;
