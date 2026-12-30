'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { db } = require('./db');
const { SECTION_META, DEFAULT_CONTENT } = require('./cms-defaults');

const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');
const IMAGES_DIR = path.join(PUBLIC_DIR, 'images');
const UPLOADS_DIR = path.join(PUBLIC_DIR, 'uploads');

const SECTION_KEYS = new Set(SECTION_META.map((item) => item.key));
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

db.exec(`
  CREATE TABLE IF NOT EXISTS site_content (
    section_key TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    visible INTEGER NOT NULL DEFAULT 1,
    updated_by TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS media_blobs (
    filename TEXT PRIMARY KEY,
    mime_type TEXT NOT NULL,
    data BLOB NOT NULL,
    size_bytes INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );
`);

const getStmt = db.prepare('SELECT section_key, data, visible, updated_by, updated_at FROM site_content WHERE section_key = ?');
const allStmt = db.prepare('SELECT section_key, data, visible, updated_by, updated_at FROM site_content');
const upsertStmt = db.prepare(`
  INSERT INTO site_content (section_key, data, visible, updated_by, updated_at)
  VALUES (?, ?, ?, ?, ?)
  ON CONFLICT(section_key) DO UPDATE SET
    data = excluded.data,
    visible = excluded.visible,
    updated_by = excluded.updated_by,
    updated_at = excluded.updated_at
`);
const deleteStmt = db.prepare('DELETE FROM site_content WHERE section_key = ?');

const upsertBlobStmt = db.prepare(`
  INSERT INTO media_blobs (filename, mime_type, data, size_bytes, created_at)
  VALUES (?, ?, ?, ?, ?)
  ON CONFLICT(filename) DO UPDATE SET
    mime_type = excluded.mime_type,
    data = excluded.data,
    size_bytes = excluded.size_bytes,
    created_at = excluded.created_at
`);
const getBlobStmt = db.prepare('SELECT filename, mime_type, data, size_bytes, created_at FROM media_blobs WHERE filename = ?');
const listBlobsStmt = db.prepare('SELECT filename, mime_type, size_bytes, created_at FROM media_blobs ORDER BY created_at DESC');
const deleteBlobStmt = db.prepare('DELETE FROM media_blobs WHERE filename = ?');

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function isSafeUrl(url) {
  const s = String(url ?? '').trim();
  if (!s) return true;
  if (s.startsWith('/') && !s.startsWith('//') && !s.includes('..')) return true;
  if (s.startsWith('#')) return true;
  if (/^https?:\/\//i.test(s)) return true;
  if (/^mailto:/i.test(s)) return true;
  if (/^tel:/i.test(s)) return true;
  return false;
}

const URL_FIELD_NAMES = new Set([
  'src', 'image', 'photo', 'headerLogo', 'footerLogo', 'favicon', 'ogImage', 'hungaryFeatureImage',
  'href', 'url', 'linkHref', 'primaryCtaHref', 'secondaryCtaHref', 'ctaHref',
  'headerCtaHref', 'backHref', 'moreLinkHref', 'ctaLinkHref', 'whatsappHref',
  'hungaryCtaHref', 'videoUrl', 'directionsUrl', 'liveUrl', 'mapEmbedUrl',
]);

function sanitizeValue(value, key = '') {
  if (typeof value === 'string') {
    const trimmed = value.slice(0, 8000);
    if (URL_FIELD_NAMES.has(key) && !isSafeUrl(trimmed)) {
      throw new Error(`Unsafe URL rejected for field "${key}". Use a relative path (/...) or https:// URL.`);
    }
    return trimmed;
  }
  if (typeof value === 'boolean' || value === null) return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (Array.isArray(value)) {
    return value.slice(0, 300).map((item) => sanitizeValue(item, key));
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      out[k] = sanitizeValue(v, k);
    }
    return out;
  }
  return '';
}

function getSection(key) {
  if (!SECTION_KEYS.has(key)) return null;
  const fallback = clone(DEFAULT_CONTENT[key]);
  const row = getStmt.get(key);
  if (!row) return fallback;
  try {
    const saved = JSON.parse(row.data);
    return {
      ...fallback,
      ...saved,
      visible: row.visible !== 0 && saved.visible !== false,
    };
  } catch {
    return fallback;
  }
}

function getSectionRecord(key) {
  if (!SECTION_KEYS.has(key)) return null;
  const meta = SECTION_META.find((m) => m.key === key);
  const row = getStmt.get(key);
  const data = getSection(key);
  return {
    key,
    page: meta.page,
    label: meta.label,
    path: meta.path,
    customized: Boolean(row),
    visible: data.visible !== false,
    updatedBy: row?.updated_by || '',
    updatedAt: row?.updated_at || null,
    data,
  };
}

function getSiteContent() {
  const rows = new Map(allStmt.all().map((row) => [row.section_key, row]));
  const content = {};
  for (const meta of SECTION_META) {
    const fallback = clone(DEFAULT_CONTENT[meta.key]);
    const row = rows.get(meta.key);
    if (!row) {
      content[meta.key] = fallback;
      continue;
    }
    try {
      const saved = JSON.parse(row.data);
      content[meta.key] = {
        ...fallback,
        ...saved,
        visible: row.visible !== 0 && saved.visible !== false,
      };
    } catch {
      content[meta.key] = fallback;
    }
  }
  return content;
}

function saveSection(key, incoming, updatedBy = '', { merge = false } = {}) {
  if (!SECTION_KEYS.has(key)) {
    throw new Error(`Unknown section "${key}".`);
  }
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
    throw new Error('Section data must be a JSON object.');
  }
  const clean = sanitizeValue(incoming);
  const base = merge ? getSection(key) : clone(DEFAULT_CONTENT[key]);
  const next = merge ? { ...base, ...clean } : { ...clean };
  const visible = next.visible === false ? 0 : 1;
  next.visible = Boolean(visible);
  const now = new Date().toISOString();
  upsertStmt.run(key, JSON.stringify(next), visible, String(updatedBy || '').slice(0, 200), now);
  return getSectionRecord(key);
}

function resetSection(key) {
  if (!SECTION_KEYS.has(key)) throw new Error(`Unknown section "${key}".`);
  deleteStmt.run(key);
  return getSectionRecord(key);
}

function countImagesInObject(obj, set = new Set()) {
  if (!obj) return set;
  if (Array.isArray(obj)) {
    for (const item of obj) countImagesInObject(item, set);
    return set;
  }
  if (typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      if (['src', 'image', 'photo', 'headerLogo', 'footerLogo', 'favicon', 'ogImage', 'hungaryFeatureImage'].includes(k)) {
        if (typeof v === 'string' && v.trim()) set.add(v.trim());
      } else {
        countImagesInObject(v, set);
      }
    }
  }
  return set;
}

function countItemsInSection(key, data) {
  switch (key) {
    case 'site': return (data.navLinks?.length || 0) + (data.exploreLinks?.length || 0) + (data.socials?.length || 0);
    case 'hero': return data.slides?.length || 0;
    case 'services': return data.items?.length || 0;
    case 'about': return data.paragraphs?.length || 0;
    case 'directory': return data.guideCountries?.length || 0;
    case 'scholarships': return (data.destinations?.length || 0) + (data.steps?.length || 0);
    case 'events': return (data.cards?.length || 0) + (data.hungaryPhotos?.length || 0);
    case 'students': return data.profiles?.length || 0;
    case 'study_materials': return data.boardStreams?.length || 0;
    case 'enquiry': return (data.courses?.length || 0) + (data.destinations?.length || 0) + (data.qualifications?.length || 0);
    case 'careers': return (data.teamTags?.length || 0) + (data.studentTags?.length || 0) + (data.roles?.length || 0);
    case 'partnerships': return (data.perks?.length || 0) + (data.collaborationTypes?.length || 0);
    case 'gallery': return (data.albums || []).reduce((sum, a) => sum + (a.photos?.length || 0), 0);
    case 'admissions': return data.students?.length || 0;
    case 'privacy': return data.sections?.length || 0;
    default: return 0;
  }
}

function listSectionsSummary() {
  const rows = new Map(allStmt.all().map((row) => [row.section_key, row]));
  return SECTION_META.map((meta) => {
    const data = getSection(meta.key);
    const row = rows.get(meta.key);
    return {
      key: meta.key,
      page: meta.page,
      label: meta.label,
      path: meta.path,
      visible: data.visible !== false,
      customized: Boolean(row),
      updatedAt: row?.updated_at || null,
      updatedBy: row?.updated_by || '',
      itemCount: countItemsInSection(meta.key, data),
      imageCount: countImagesInObject(data).size,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Media Library (public/images + public/uploads)                     */
/* ------------------------------------------------------------------ */

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg']);

function walkImages(dir, baseUrl, source, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkImages(full, `${baseUrl}/${entry.name}`, source, results);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (!IMAGE_EXTENSIONS.has(ext)) continue;
      const stat = fs.statSync(full);
      const url = `${baseUrl}/${entry.name}`;
      const folder = path.relative(PUBLIC_DIR, dir).replace(/\\/g, '/');
      results.push({
        filename: entry.name,
        url,
        folder,
        sizeBytes: stat.size,
        modifiedAt: stat.mtime.toISOString(),
        source,
      });
    }
  }
  return results;
}

function listMedia() {
  const diskUploads = walkImages(UPLOADS_DIR, '/uploads', 'upload', []);
  const seenUrls = new Set(diskUploads.map((m) => m.url));
  const dbUploads = listBlobsStmt.all()
    .map((row) => ({
      filename: row.filename,
      url: `/uploads/${row.filename}`,
      folder: 'uploads',
      sizeBytes: row.size_bytes,
      modifiedAt: row.created_at,
      source: 'upload',
    }))
    .filter((item) => !seenUrls.has(item.url));
  const uploads = [...diskUploads, ...dbUploads];
  const builtins = walkImages(IMAGES_DIR, '/images', 'builtin', []);
  uploads.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
  builtins.sort((a, b) => a.url.localeCompare(b.url));
  return [...uploads, ...builtins];
}

function getMediaBlob(filename) {
  const safeName = path.basename(String(filename || ''));
  if (!safeName || safeName !== filename || safeName.includes('..')) {
    return null;
  }
  const row = getBlobStmt.get(safeName);
  if (!row) return null;
  return {
    filename: row.filename,
    mimeType: row.mime_type,
    data: Buffer.from(row.data),
    sizeBytes: row.size_bytes,
    createdAt: row.created_at,
  };
}

function detectImageType(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: '.jpg' };
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47
  ) {
    return { mime: 'image/png', ext: '.png' };
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: '.webp' };
  }
  if (buffer.length >= 6 && (buffer.toString('ascii', 0, 6) === 'GIF87a' || buffer.toString('ascii', 0, 6) === 'GIF89a')) {
    return { mime: 'image/gif', ext: '.gif' };
  }
  return null;
}

function parseAndValidateImage({ filename, dataUrl }) {
  if (!dataUrl || typeof dataUrl !== 'string') {
    throw new Error('No image data provided.');
  }
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    throw new Error('Only JPG, PNG, WebP, and GIF images are allowed.');
  }
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (!buffer.length) throw new Error('Uploaded image is empty.');
  if (buffer.length > MAX_UPLOAD_BYTES) throw new Error('Image exceeds the 8 MB limit.');

  const detected = detectImageType(buffer);
  if (!detected) {
    throw new Error('File contents do not match a valid JPG, PNG, WebP, or GIF image.');
  }

  const base = path
    .basename(String(filename || 'image'), path.extname(String(filename || 'image')))
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'image';

  const unique = `${base}-${crypto.randomBytes(4).toString('hex')}${detected.ext}`;
  return { unique, buffer, detected };
}

function saveUploadedImage({ filename, dataUrl }) {
  const { unique, buffer, detected } = parseAndValidateImage({ filename, dataUrl });
  const now = new Date().toISOString();

  // Persist to SQLite so /uploads/:filename keeps working even if public/uploads/ is wiped on restart.
  upsertBlobStmt.run(unique, detected.mime, buffer, buffer.length, now);

  // Also write to public/uploads/ for fast static serving when disk is writable.
  try {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    fs.writeFileSync(path.join(UPLOADS_DIR, unique), buffer);
  } catch (err) {
    console.warn('[cms] Could not write upload to disk (stored in SQLite):', err.message);
  }

  return {
    filename: unique,
    url: `/uploads/${unique}`,
    folder: 'uploads',
    mimeType: detected.mime,
    sizeBytes: buffer.length,
    source: 'upload',
    storage: 'local',
  };
}

function deleteUploadedImage(filename) {
  const safeName = path.basename(String(filename || ''));
  if (!safeName || safeName !== filename || safeName.includes('..')) {
    throw new Error('Invalid filename.');
  }
  const target = path.join(UPLOADS_DIR, safeName);
  const resolved = path.resolve(target);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid file path.');
  }
  const blobResult = deleteBlobStmt.run(safeName);
  let diskDeleted = false;
  if (fs.existsSync(resolved)) {
    fs.unlinkSync(resolved);
    diskDeleted = true;
  }
  return diskDeleted || blobResult.changes > 0;
}

/* ------------------------------------------------------------------ */
/* Self-check: verify every section & every referenced image          */
/* ------------------------------------------------------------------ */

function runContentHealthCheck() {
  const content = getSiteContent();
  const sections = listSectionsSummary();
  const missingImages = [];
  let checkedImages = 0;

  for (const meta of SECTION_META) {
    const urls = countImagesInObject(content[meta.key]);
    for (const url of urls) {
      if (/^(https?:\/\/|data:)/i.test(url)) continue;
      checkedImages += 1;
      let cleanPath = url.split('?')[0].split('#')[0].replace(/^\/+/, '');
      try {
        cleanPath = decodeURIComponent(cleanPath);
      } catch {
        // Keep raw path if percent-encoding is malformed.
      }
      const diskPath = path.resolve(PUBLIC_DIR, cleanPath);
      const insidePublic = diskPath.startsWith(PUBLIC_DIR + path.sep);
      if (insidePublic && fs.existsSync(diskPath)) continue;

      if (cleanPath.startsWith('uploads/')) {
        const uploadName = path.basename(cleanPath);
        if (cleanPath === `uploads/${uploadName}` && getBlobStmt.get(uploadName)) {
          continue;
        }
      }

      missingImages.push({ section: meta.key, url });
    }
  }

  return {
    ok: missingImages.length === 0,
    totalSections: sections.length,
    visibleSections: sections.filter((s) => s.visible).length,
    totalMediaFiles: listMedia().length,
    checkedImages,
    missingImages,
    sections,
  };
}

module.exports = {
  SECTION_META,
  SECTION_KEYS,
  DEFAULT_CONTENT,
  getSection,
  getSectionRecord,
  getSiteContent,
  saveSection,
  resetSection,
  listSectionsSummary,
  listMedia,
  getMediaBlob,
  parseAndValidateImage,
  saveUploadedImage,
  deleteUploadedImage,
  runContentHealthCheck,
  isSafeUrl,
};
