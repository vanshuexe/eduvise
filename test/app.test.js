'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { test, before, after } = require('node:test');
const bcrypt = require('bcryptjs');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eduvise-test-'));
const password = 'integration-test-password-123';

process.env.NODE_ENV = 'test';
process.env.DATABASE_PATH = path.join(tempDir, 'test.sqlite');
process.env.SITE_URL = 'http://127.0.0.1';
process.env.SESSION_SECRET = 'test-session-secret-that-is-long-enough';
process.env.COOKIE_SECURE = 'false';
process.env.TRUST_PROXY = '';
process.env.SMTP_HOST = '';
process.env.WHATSAPP_NUMBER = '919707612678';
process.env.ADMIN_EMAIL = 'owner@example.com';
process.env.ADMIN_PASSWORD_HASH = bcrypt.hashSync(password, 4);
process.env.ADMIN_TOTP_SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';

const app = require('../src/app');
const totp = require('../src/totp');
const db = require('../src/db');

let server;
let base;

const jar = new Map();

function cookieHeader() {
  return [...jar.entries()].map(([key, value]) => `${key}=${value}`).join('; ');
}

function absorbCookies(response) {
  const cookies = response.headers.getSetCookie?.() || [];
  for (const cookie of cookies) {
    const pair = cookie.split(';')[0];
    const index = pair.indexOf('=');
    jar.set(pair.slice(0, index), pair.slice(index + 1));
  }
}

async function request(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (jar.size) headers.cookie = cookieHeader();
  const response = await fetch(`${base}${url}`, { ...options, headers, redirect: 'manual' });
  absorbCookies(response);
  return response;
}

function csrfFrom(html) {
  return html.match(/name="_csrf" value="([^"]+)"/)?.[1];
}

function formBody(values) {
  return new URLSearchParams(values).toString();
}

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('public pages and enquiry API', async () => {
  let response = await request('/');
  let html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /From dreams/);
  assert.match(html, /\/images\/eduvise-logo\.jpg/);
  assert.doesNotMatch(html, /data:image/);
  assert.match(html, /href="\/privacy"/);
  assert.match(html, /href="\/admissions"/);
  assert.match(html, /href="\/css\/styles\.css\?v=/);
  assert.doesNotMatch(html, /class="afg-photo/);
  assert.match(html, /data-partner-country="India"/);
  assert.match(html, /Indian university listings are temporarily unavailable/);
  assert.doesNotMatch(html, /Assam down town University/);
  assert.equal((html.match(/<form[^>]+data-enquiry-form/g) || []).length, 5);

  response = await request('/api/catalog');
  assert.equal(response.status, 200);
  const publicCatalog = (await response.json()).items;
  assert.ok(publicCatalog.some((item) => item.kind === 'country' && item.name === 'India'));
  assert.ok(publicCatalog.some((item) => item.kind === 'scholarship' && item.country === 'India'));
  assert.ok(!publicCatalog.some((item) => item.country === 'India' && ['university', 'course'].includes(item.kind)));

  response = await request('/privacy');
  assert.equal(response.status, 200);
  assert.match(await response.text(), /Privacy Notice/);

  response = await request('/gallery');
  assert.equal(response.status, 200);
  const galleryHtml = await response.text();
  assert.match(galleryHtml, /Career Counselling Gallery/);
  assert.match(galleryHtml, /Air Force School Career Counselling/);
  assert.match(galleryHtml, /Army School Career Counselling/);
  assert.match(galleryHtml, /KV Namrup Career Counselling/);
  assert.match(galleryHtml, /Navodaya Vidyalaya Barpeta/);
  assert.match(galleryHtml, /Biggest Career Counselling of Northeast/);
  assert.match(galleryHtml, /Amar Balmiki/);
  assert.equal((galleryHtml.match(/class="afg-photo/g) || []).length, 30);
  assert.equal((galleryHtml.match(/data-album="KV Namrup Career Counselling"/g) || []).length, 3);
  assert.equal((galleryHtml.match(/data-album="Navodaya Vidyalaya Barpeta"/g) || []).length, 5);

  response = await request('/admissions');
  assert.equal(response.status, 200);
  const admissionsHtml = await response.text();
  assert.match(admissionsHtml, /Admissions by Us/);
  assert.equal((admissionsHtml.match(/<tr><td>\d{2}<\/td><th scope="row">/g) || []).length, 28);
  assert.match(admissionsHtml, /Anshul Karmakar/);
  assert.match(admissionsHtml, /Harshjit/);
  assert.match(admissionsHtml, /B\.Ed admissions/);
  assert.match(admissionsHtml, /Rita Manjuri Boruah/);
  assert.match(admissionsHtml, /Barnali Dey/);
  assert.match(admissionsHtml, /Physical Science/);
  assert.match(admissionsHtml, /Computer Science/);
  assert.match(admissionsHtml, /data-label="Course"/);
  assert.match(admissionsHtml, /data-label="Subject"/);
  assert.match(admissionsHtml, /Chat on WhatsApp/);
  assert.match(admissionsHtml, /href="\/css\/styles\.css\?v=/);
  assert.doesNotMatch(admissionsHtml, /Student ID/);

  response = await request('/healthz');
  assert.equal(response.status, 200);
  assert.equal((await response.json()).ok, true);

  response = await request('/missing-page');
  assert.equal(response.status, 404);

  response = await request('/api/enquiries', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'student' }),
  });
  assert.equal(response.status, 400);

  const payload = {
    type: 'student',
    student: 'Integration Student',
    phone: '+91 97076 12678',
    email: 'student@example.com',
    course: 'BBA',
    destination: 'Study in India',
    qualification: 'Class 12',
    city: 'Jorhat',
    message: 'Please share admission details.',
    consent: 'yes',
    website: '',
  };

  response = await request('/api/enquiries', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const result = await response.json();
  assert.equal(response.status, 201);
  assert.equal(result.ok, true);
  assert.ok(result.id > 0);
  assert.match(result.whatsappUrl, /wa\.me/);

  const stored = db.getEnquiry(result.id);
  assert.equal(stored.name, 'Integration Student');
  assert.equal(stored.type, 'student');
  assert.equal(stored.status, 'new');
});

test('owner dashboard requires password and TOTP', async () => {
  let response = await request('/admin');
  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), '/admin/login');

  response = await request('/admin/login');
  let html = await response.text();
  assert.equal(response.status, 200);
  const firstToken = csrfFrom(html);
  assert.ok(firstToken);

  // Missing CSRF token is rejected.
  response = await request('/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: formBody({ email: 'owner@example.com', password }),
  });
  assert.equal(response.status, 403);

  response = await request('/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: formBody({ _csrf: firstToken, email: 'owner@example.com', password: 'wrong-password' }),
  });
  assert.equal(response.status, 401);

  // The failed attempt rotates nothing, but reload the page for a fresh token.
  response = await request('/admin/login');
  html = await response.text();
  const loginToken = csrfFrom(html);

  response = await request('/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: formBody({ _csrf: loginToken, email: 'owner@example.com', password }),
  });
  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), '/admin/2fa');

  response = await request('/admin/2fa');
  html = await response.text();
  assert.equal(response.status, 200);
  const twoFactorToken = csrfFrom(html);
  assert.ok(twoFactorToken);

  response = await request('/admin/2fa', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: formBody({ _csrf: twoFactorToken, code: '000000' }),
  });
  assert.equal(response.status, 401);

  const code = totp.generateToken(
    process.env.ADMIN_TOTP_SECRET,
    Math.floor(Date.now() / 30000),
  );

  response = await request('/admin/2fa', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: formBody({ _csrf: twoFactorToken, code }),
  });
  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), '/admin');

  response = await request('/admin');
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Integration Student/);
  assert.match(html, /Enquiries/);

  const detailId = html.match(/\/admin\/enquiries\/(\d+)/)?.[1];
  assert.ok(detailId);

  response = await request(`/admin/enquiries/${detailId}`);
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /student@example\.com/);

  const detailToken = csrfFrom(html);
  response = await request(`/admin/enquiries/${detailId}/status`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: formBody({ _csrf: detailToken, status: 'contacted' }),
  });
  assert.equal(response.status, 302);
  assert.equal(db.getEnquiry(detailId).status, 'contacted');

  response = await request('/admin/export.csv');
  const csv = await response.text();
  assert.equal(response.status, 200);
  assert.match(csv, /Integration Student/);
  assert.match(csv, /Student enquiry/);

  response = await request('/admin/catalog');
  html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /University &amp; scholarship directory/);
  const catalogToken = csrfFrom(html);

  response = await request('/admin/catalog', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: formBody({ _csrf: catalogToken, kind: 'scholarship', name: 'Test award', country: 'India', state: 'Assam', funding: 'Fully funded', source: 'State government' }),
  });
  assert.equal(response.status, 302);
  let catalog = await (await request('/api/catalog')).json();
  const award = catalog.items.find((item) => item.name === 'Test award');
  assert.ok(award);
  assert.equal(award.state, 'Assam');

  response = await request('/admin/catalog', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: formBody({ _csrf: catalogToken, id: award.id, kind: 'scholarship', name: 'Updated award', country: 'India', state: 'Assam' }),
  });
  assert.equal(response.status, 302);
  catalog = await (await request('/api/catalog')).json();
  assert.ok(catalog.items.some((item) => item.name === 'Updated award'));

  response = await request(`/admin/catalog/${award.id}/delete`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: formBody({ _csrf: catalogToken }),
  });
  assert.equal(response.status, 302);
  catalog = await (await request('/api/catalog')).json();
  assert.ok(!catalog.items.some((item) => item.id === award.id));

  response = await request('/admin/logout', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: formBody({ _csrf: detailToken }),
  });
  assert.equal(response.status, 302);

  response = await request('/admin');
  assert.equal(response.status, 302);
  assert.equal(response.headers.get('location'), '/admin/login');
});

test('TOTP verifier rejects reused or malformed codes', () => {
  const secret = process.env.ADMIN_TOTP_SECRET;
  const now = 1_800_000_000_000;
  const code = totp.generateToken(secret, Math.floor(now / 30000));
  assert.equal(totp.verify(code, secret, 1, now), true);
  assert.equal(totp.verify('12345', secret, 1, now), false);
  assert.equal(totp.verify('abcdef', secret, 1, now), false);
  assert.equal(totp.verify(code, secret, 0, now + 120_000), false);
});
