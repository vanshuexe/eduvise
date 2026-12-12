'use strict';

const path = require('node:path');
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const compression = require('compression');
const config = require('./config');
const { SqliteSessionStore } = require('./db');
const publicRoutes = require('./routes/public');
const adminRoutes = require('./routes/admin');

const app = express();

app.disable('x-powered-by');

if (config.trustProxy) {
  const value = String(config.trustProxy);
  app.set('trust proxy', /^\d+$/.test(value) ? Number(value) : value === 'true' ? true : value);
}

app.set('views', path.join(__dirname, '..', 'views'));
app.set('view engine', 'ejs');

app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'"],
        'img-src': ["'self'", 'data:', 'https://ik.imagekit.io'],
        'font-src': ["'self'", 'data:'],
        'connect-src': ["'self'"],
        'frame-src': ["'self'", 'https://www.google.com'],
        'form-action': ["'self'"],
        'frame-ancestors': ["'none'"],
        'base-uri': ["'self'"],
        'object-src': ["'none'"],
        'upgrade-insecure-requests': config.isProduction ? [] : null,
      },
    },
    crossOriginEmbedderPolicy: false,
    frameguard: { action: 'deny' },
    hsts: config.isProduction ? undefined : false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  }),
);

app.use(compression());
app.use(express.json({ limit: '32kb' }));
app.use(express.urlencoded({ extended: false, limit: '32kb' }));

app.use(
  express.static(path.join(__dirname, '..', 'public'), {
    maxAge: config.isProduction ? '7d' : 0,
    etag: true,
    setHeaders(res, filePath) {
      if (filePath.includes(`${path.sep}images${path.sep}`)) {
        res.setHeader('Cache-Control', config.isProduction ? 'public, max-age=2592000, immutable' : 'no-cache');
      } else if (filePath.endsWith('.css')) {
        // CSS changes often; avoid stale mobile layouts after a deployment.
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  }),
);

app.use(
  session({
    name: 'eduvise.sid',
    secret: config.sessionSecret,
    store: new SqliteSessionStore(),
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.cookieSecure,
      maxAge: config.sessionMaxAgeMs,
    },
  }),
);

app.use((req, res, next) => {
  res.locals.siteUrl = config.siteUrl;
  res.locals.year = new Date().getFullYear();
  res.locals.currentPath = req.path;
  next();
});

app.use('/', publicRoutes);
app.use('/admin', adminRoutes);

app.use((req, res) => {
  res.status(404);
  if (req.path.startsWith('/api/')) {
    return res.json({ ok: false, message: 'Not found.' });
  }
  return res.render('error', {
    title: 'Page not found',
    status: 404,
    message: 'The page you are looking for could not be found.',
  });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  const status = Number(error.status) || 500;
  if (status >= 500) {
    console.error('[server]', error);
  }

  if (req.path.startsWith('/api/')) {
    return res.status(status).json({
      ok: false,
      message: status >= 500 ? 'Something went wrong. Please try again.' : error.message,
    });
  }

  return res.status(status).render('error', {
    title: status === 500 ? 'Something went wrong' : 'Request error',
    status,
    message:
      status >= 500 && config.isProduction
        ? 'Something went wrong on our side. Please try again or contact us on WhatsApp.'
        : error.message,
  });
});

module.exports = app;
