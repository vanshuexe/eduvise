'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { test, before, after } = require('node:test');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eduvise-test-'));

process.env.NODE_ENV = 'test';
process.env.DATABASE_PATH = path.join(tempDir, 'test.sqlite');
process.env.SITE_URL = 'http://127.0.0.1';
process.env.TRUST_PROXY = '';
process.env.SMTP_HOST = '';
process.env.WHATSAPP_NUMBER = '919707612678';

const app = require('../src/app');
const db = require('../src/db');
const cms = require('../src/cms');

let server;
let base;

async function request(url, options = {}) {
  return fetch(`${base}${url}`, { ...options, redirect: 'manual' });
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
  assert.match(html, /Parul University/);
  assert.match(html, /\/images\/partner-parul\.png/);
  assert.doesNotMatch(html, /Assam down town University/);
  assert.equal((html.match(/<form[^>]+data-enquiry-form/g) || []).length, 5);

  response = await request('/api/catalog');
  assert.equal(response.status, 200);
  const publicCatalog = (await response.json()).items;
  assert.ok(publicCatalog.some((item) => item.kind === 'country' && item.name === 'India'));
  assert.ok(publicCatalog.some((item) => item.kind === 'scholarship' && item.country === 'India'));
  assert.ok(publicCatalog.some((item) => item.country === 'India' && item.kind === 'university' && item.name === 'Parul University'));
  assert.ok(!publicCatalog.some((item) => item.country === 'India' && item.kind === 'university' && item.name === 'Assam down town University'));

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
  assert.equal((admissionsHtml.match(/<tr>\s*<td>\d{2}<\/td>\s*<th scope="row">/g) || []).length, 28);
  assert.match(admissionsHtml, /All students/);
  assert.match(admissionsHtml, /Anshul Karmakar/);
  assert.match(admissionsHtml, /Harshjit/);
  assert.match(admissionsHtml, /Rita Manjuri Boruah/);
  assert.match(admissionsHtml, /Barnali Dey/);
  assert.match(admissionsHtml, /B\.Ed · Physical Science/);
  assert.match(admissionsHtml, /B\.Ed · Computer Science/);
  assert.doesNotMatch(admissionsHtml, /class="admissions-jump"/);
  assert.doesNotMatch(admissionsHtml, /id="bed-admissions"/);
  assert.match(admissionsHtml, /data-label="Course"/);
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

test('admin panel routes are protected by Supabase auth', async () => {
  // Unauthenticated access to protected routes redirects to /admin/login.
  for (const route of ['/admin', '/admin/pages', '/admin/pages/hero', '/admin/media', '/admin/catalog', '/admin/audit', '/admin/export.csv']) {
    const response = await request(route);
    assert.equal(response.status, 302, `Expected ${route} to redirect to /admin/login`);
    assert.equal(response.headers.get('location'), '/admin/login');
  }

  // Login page renders cleanly with a CSRF token and Supabase status.
  const loginRes = await request('/admin/login');
  assert.equal(loginRes.status, 200);
  const loginHtml = await loginRes.text();
  assert.match(loginHtml, /Admin Sign In/);
  assert.match(loginHtml, /name="_csrf" value="([a-f0-9]+)"/);
  assert.match(loginHtml, /@supabase\/server/);

  // Missing CSRF token is rejected with 403.
  const csrfFail = await request('/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ email: 'admin@example.com', password: 'secret' }).toString(),
  });
  assert.equal(csrfFail.status, 403);

  // Protected Bearer/cookie APIs reject requests without valid auth.
  for (const endpoint of ['/admin/api/me', '/admin/api/pages', '/admin/api/pages/hero', '/admin/api/media', '/admin/api/health-check']) {
    const apiRes = await request(endpoint);
    assert.equal(apiRes.status, 401, `Expected ${endpoint} to return 401`);
    const apiBody = await apiRes.json();
    assert.equal(apiBody.ok, false);
  }
});

test('all pages, sections, images, and CMS flows work end-to-end', async () => {
  // 1. Health check verifies every single section and image path exists on disk.
  const health = cms.runContentHealthCheck();
  assert.equal(health.totalSections, 17);
  assert.equal(health.visibleSections, 17);
  assert.deepEqual(health.missingImages, [], `Missing images: ${JSON.stringify(health.missingImages)}`);
  assert.ok(health.checkedImages >= 40);

  // 2. Public CMS read APIs return every section.
  let res = await request('/api/site-content');
  assert.equal(res.status, 200);
  const all = await res.json();
  assert.equal(all.ok, true);
  assert.equal(Object.keys(all.content).length, 17);

  res = await request('/api/site-content/hero');
  assert.equal(res.status, 200);
  assert.equal((await res.json()).data.titleLine1, 'From dreams');

  res = await request('/api/site-content/nonexistent');
  assert.equal(res.status, 404);

  // 3. Editing a section updates live HTML across Home, Gallery, Admissions, and Privacy.
  cms.saveSection('hero', { titleLine1: 'Edited Headline Check' }, 'tester@example.com', { merge: true });
  let html = await (await request('/')).text();
  assert.match(html, /Edited Headline Check/);

  // Visibility toggle hides a section immediately.
  cms.saveSection('partnerships', { visible: false }, 'tester@example.com', { merge: true });
  html = await (await request('/')).text();
  assert.doesNotMatch(html, /id="partnerships"/);

  // Add/remove item with student photo on Admissions page reflects immediately.
  const adm = cms.getSection('admissions');
  cms.saveSection('admissions', {
    students: [...adm.students, { name: 'CMS Test Student', course: 'B.Des', photo: '/images/student-yash.jpg' }],
  }, 'tester@example.com', { merge: true });
  html = await (await request('/admissions')).text();
  assert.match(html, /CMS Test Student/);
  assert.match(html, /src="\/images\/student-yash\.jpg" alt="CMS Test Student"/);

  // Add album photo on Gallery page reflects immediately.
  const gal = cms.getSection('gallery');
  const nextAlbums = [...gal.albums];
  nextAlbums[0] = {
    ...nextAlbums[0],
    photos: [...nextAlbums[0].photos, { src: '/images/event-group.jpg', width: 1280, height: 960, alt: 'CMS Added Photo' }],
  };
  cms.saveSection('gallery', { albums: nextAlbums }, 'tester@example.com', { merge: true });
  html = await (await request('/gallery')).text();
  assert.match(html, /CMS Added Photo/);

  // Privacy section edit reflects immediately.
  cms.saveSection('privacy', { heading: 'Updated Privacy Heading' }, 'tester@example.com', { merge: true });
  html = await (await request('/privacy')).text();
  assert.match(html, /Updated Privacy Heading/);

  // Unsafe URLs are rejected (including hungaryFeatureImage).
  assert.throws(() => {
    cms.saveSection('hero', { primaryCtaHref: 'javascript:alert(1)' }, 'tester@example.com', { merge: true });
  }, /Unsafe URL/);
  assert.throws(() => {
    cms.saveSection('events', { hungaryFeatureImage: 'javascript:alert(1)' }, 'tester@example.com', { merge: true });
  }, /Unsafe URL/);

  // Reset restores defaults cleanly.
  for (const key of ['hero', 'partnerships', 'admissions', 'gallery', 'privacy']) {
    cms.resetSection(key);
  }
  html = await (await request('/')).text();
  assert.match(html, /From dreams/);
  assert.match(html, /id="partnerships"/);

  // 4. Media upload, list, and delete work with strict magic-byte validation
  //    AND survive public/uploads/ disk loss via SQLite media_blobs fallback.
  assert.throws(() => {
    cms.saveUploadedImage({ filename: 'fake.png', dataUrl: 'data:image/png;base64,bm90LWFuLWltYWdl' });
  }, /do not match/);

  const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const uploaded = cms.saveUploadedImage({ filename: 'test-pixel.png', dataUrl: tinyPng });
  assert.match(uploaded.url, /^\/uploads\/test-pixel-[a-f0-9]+\.png$/);
  assert.ok(cms.listMedia().some((m) => m.filename === uploaded.filename));

  // Simulate ephemeral container restart wiping public/uploads/
  const diskUploadPath = path.join(__dirname, '..', 'public', 'uploads', uploaded.filename);
  if (fs.existsSync(diskUploadPath)) fs.unlinkSync(diskUploadPath);

  const blobRes = await request(uploaded.url);
  assert.equal(blobRes.status, 200);
  assert.equal(blobRes.headers.get('content-type'), 'image/png');

  cms.saveSection('hero', { slides: [{ src: uploaded.url, alt: 'Blob test' }] }, 'tester@example.com', { merge: true });
  const blobHealth = cms.runContentHealthCheck();
  assert.deepEqual(blobHealth.missingImages, []);
  cms.resetSection('hero');

  assert.equal(cms.deleteUploadedImage(uploaded.filename), true);
  assert.ok(!cms.listMedia().some((m) => m.filename === uploaded.filename));
  const afterDelRes = await request(uploaded.url);
  assert.equal(afterDelRes.status, 404);
});
