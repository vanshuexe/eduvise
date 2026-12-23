'use strict';

const { db } = require('./db');
const partnerNames = require('./partner-universities.json');

const KINDS = ['country', 'state', 'university', 'course', 'scholarship'];
const FIELDS = ['kind', 'name', 'country', 'state', 'university', 'course', 'eligibility', 'fees', 'budget', 'funding', 'amount', 'included', 'source', 'requirements', 'details'];

db.exec(`
  CREATE TABLE IF NOT EXISTS catalog (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL CHECK (kind IN ('country','state','university','course','scholarship')),
    name TEXT NOT NULL,
    country TEXT NOT NULL DEFAULT '',
    state TEXT NOT NULL DEFAULT '',
    university TEXT NOT NULL DEFAULT '',
    course TEXT NOT NULL DEFAULT '',
    eligibility TEXT NOT NULL DEFAULT '',
    fees TEXT NOT NULL DEFAULT '',
    budget INTEGER,
    funding TEXT NOT NULL DEFAULT '',
    amount TEXT NOT NULL DEFAULT '',
    included TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT '',
    requirements TEXT NOT NULL DEFAULT '',
    details TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_catalog_kind_location ON catalog (kind, country, state);
  CREATE TABLE IF NOT EXISTS catalog_meta (key TEXT PRIMARY KEY);
`);

// Existing installations predate the structured scholarship award fields.
const catalogColumns = new Set(db.prepare('PRAGMA table_info(catalog)').all().map((column) => column.name));
for (const [column, definition] of [['amount', "TEXT NOT NULL DEFAULT ''"], ['included', "TEXT NOT NULL DEFAULT ''"]]) {
  if (!catalogColumns.has(column)) db.exec(`ALTER TABLE catalog ADD COLUMN ${column} ${definition}`);
}

const listStatement = db.prepare('SELECT * FROM catalog ORDER BY kind, country, state, name');
const getStatement = db.prepare('SELECT * FROM catalog WHERE id = ?');
const insertStatement = db.prepare(`INSERT INTO catalog (${FIELDS.join(', ')}, created_at, updated_at) VALUES (${FIELDS.map(() => '?').join(', ')}, ?, ?)`);
const updateStatement = db.prepare(`UPDATE catalog SET ${FIELDS.map((field) => `${field} = ?`).join(', ')}, updated_at = ? WHERE id = ?`);
const deleteStatement = db.prepare('DELETE FROM catalog WHERE id = ?');

if (!db.prepare("SELECT key FROM catalog_meta WHERE key = 'initial_seed'").get()) {
  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare('SELECT COUNT(*) AS count FROM catalog').get().count === 0) {
      const now = new Date().toISOString();
      const seed = (kind, name, country = '') => {
        const item = { kind, name, country };
        insertStatement.run(...FIELDS.map((field) => item[field] ?? (field === 'budget' ? null : '')), now, now);
      };
      seed('country', 'India');
      seed('country', 'Hungary');
      [
        'Semmelweis University', 'University of Pécs', 'International Business School',
        'Széchenyi István University', 'Hungarian University of Sports Science',
        'University of Debrecen', 'Budapest Business School', 'Óbuda University',
      ].forEach((name) => seed('university', name, 'Hungary'));
    }
    db.prepare("INSERT INTO catalog_meta (key) VALUES ('initial_seed')").run();
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

// Add verified India locations to existing installations without replacing owner edits.
if (!db.prepare("SELECT key FROM catalog_meta WHERE key = 'india_seed_v1'").get()) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const now = new Date().toISOString();
    const exists = db.prepare('SELECT id FROM catalog WHERE kind = ? AND name = ? AND country = ?');
    const add = (kind, name, country, state = '') => {
      if (!exists.get(kind, name, country)) {
        const item = { kind, name, country, state };
        insertStatement.run(...FIELDS.map((field) => item[field] ?? (field === 'budget' ? null : '')), now, now);
      }
    };
    add('state', 'Assam', 'India');
    add('state', 'Gujarat', 'India');
    add('university', 'Assam down town University', 'India', 'Assam');
    add('university', 'Parul University', 'India', 'Gujarat');
    db.prepare("INSERT INTO catalog_meta (key) VALUES ('india_seed_v1')").run();
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

if (!db.prepare("SELECT key FROM catalog_meta WHERE key = 'scholarship_seed_v1'").get()) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const exists = db.prepare('SELECT id FROM catalog WHERE kind = ? AND name = ? AND country = ?');
    const now = new Date().toISOString();
    const add = (item) => {
      if (!exists.get('scholarship', item.name, item.country)) {
        insertStatement.run(...FIELDS.map((field) => item[field] ?? (field === 'budget' ? null : '')), now, now);
      }
    };
    add({
      kind: 'scholarship', name: 'Stipendium Hungaricum', country: 'Hungary',
      source: 'Government',
      details: 'Hungarian Government programme covering tuition and providing a stipend and accommodation support. Check current country, course and application rules.',
    });
    add({
      kind: 'scholarship', name: 'PM-USP Central Sector Scholarship for College and University Students', country: 'India',
      source: 'Central government', funding: 'Partially funded',
      eligibility: 'Merit and means based. See current National Scholarship Portal criteria.',
      details: 'Financial support for eligible students in regular higher education. Confirm current eligibility and dates on the National Scholarship Portal.',
    });
    db.prepare("INSERT INTO catalog_meta (key) VALUES ('scholarship_seed_v1')").run();
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

if (!db.prepare("SELECT key FROM catalog_meta WHERE key = 'partner_workbook_v1'").get()) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const now = new Date().toISOString();
    const existing = db.prepare('SELECT kind, name, country FROM catalog WHERE kind IN (\'country\', \'university\')').all();
    const normalized = (value) => String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const seen = new Set(existing.map((item) => `${item.kind}:${normalized(item.country)}:${normalized(item.name)}`));
    const add = (kind, name, country = '') => {
      const id = `${kind}:${normalized(country)}:${normalized(name)}`;
      if (seen.has(id)) return;
      const item = { kind, name, country };
      insertStatement.run(...FIELDS.map((field) => item[field] ?? (field === 'budget' ? null : '')), now, now);
      seen.add(id);
    };
    for (const item of partnerNames) {
      add('country', item.country);
      add('university', item.name, item.country);
    }
    db.prepare("INSERT INTO catalog_meta (key) VALUES ('partner_workbook_v1')").run();
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

// Import the supplied guides once, preserving existing owner-maintained fields.
if (!db.prepare("SELECT key FROM catalog_meta WHERE key = 'international_guides_v1'").get()) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const now = new Date().toISOString();
    const guides = require('./scholarship-guides');
    const find = db.prepare('SELECT * FROM catalog WHERE kind = ? AND name = ? AND country = ?');
    for (const country of new Set(guides.map((item) => item.country))) {
      if (!db.prepare("SELECT id FROM catalog WHERE kind = 'country' AND name = ?").get(country)) {
        const item = { kind: 'country', name: country };
        insertStatement.run(...FIELDS.map((field) => item[field] ?? (field === 'budget' ? null : '')), now, now);
      }
    }
    for (const item of guides) {
      const existing = find.get(item.kind, item.name, item.country);
      if (existing) {
        const merged = FIELDS.map((field) => existing[field] || item[field] || (field === 'budget' ? null : ''));
        updateStatement.run(...merged, now, existing.id);
      } else {
        insertStatement.run(...FIELDS.map((field) => item[field] ?? (field === 'budget' ? null : '')), now, now);
      }
    }
    db.prepare("INSERT INTO catalog_meta (key) VALUES ('international_guides_v1')").run();
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

// Fill the structured amount and coverage fields on guide entries created before
// they existed. Only untouched rows are changed, so owner edits stay intact.
if (!db.prepare("SELECT key FROM catalog_meta WHERE key = 'international_guides_v2'").get()) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const now = new Date().toISOString();
    const guides = require('./scholarship-guides');
    const find = db.prepare('SELECT id, amount, included FROM catalog WHERE kind = ? AND name = ? AND country = ?');
    const fill = db.prepare('UPDATE catalog SET amount = ?, included = ?, updated_at = ? WHERE id = ?');
    for (const item of guides) {
      const existing = find.get(item.kind, item.name, item.country);
      if (existing && !existing.amount && !existing.included) {
        fill.run(item.amount || '', item.included || '', now, existing.id);
      }
    }
    db.prepare("INSERT INTO catalog_meta (key) VALUES ('international_guides_v2')").run();
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function listCatalog() {
  return listStatement.all();
}

// Keep owner-maintained records in the dashboard, and only publish approved
// Indian university listings publicly (currently Parul University).
const PUBLIC_INDIA_UNIVERSITIES = new Set(['parul university']);
function listPublicCatalog() {
  return listCatalog().filter((item) => {
    if (item.country !== 'India') return true;
    if (item.kind === 'university') return PUBLIC_INDIA_UNIVERSITIES.has(item.name.trim().toLowerCase());
    if (item.kind === 'course') return PUBLIC_INDIA_UNIVERSITIES.has(item.university.trim().toLowerCase());
    return true;
  });
}

function getCatalogItem(id) {
  return getStatement.get(Number(id));
}

function normalizeCatalogItem(input) {
  const item = Object.fromEntries(FIELDS.map((field) => [field, String(input[field] ?? '').trim().slice(0, field === 'details' ? 2000 : 500)]));
  if (!KINDS.includes(item.kind) || !item.name) throw new Error('Choose a type and enter a name.');
  if (item.kind === 'state' && !item.country) throw new Error('Choose a country for the state.');
  if (['university', 'scholarship'].includes(item.kind) && !item.country) throw new Error('Choose a country.');
  if (item.budget && (!/^\d+$/.test(item.budget) || Number(item.budget) > 1000000000)) throw new Error('Budget must be a positive amount in INR.');
  item.budget = item.budget ? Number(item.budget) : null;
  return item;
}

function saveCatalogItem(input, id) {
  const item = normalizeCatalogItem(input);
  const values = FIELDS.map((field) => item[field]);
  const now = new Date().toISOString();
  if (id) {
    if (!getCatalogItem(id)) throw new Error('That entry no longer exists.');
    updateStatement.run(...values, now, Number(id));
    return Number(id);
  }
  return Number(insertStatement.run(...values, now, now).lastInsertRowid);
}

function deleteCatalogItem(id) {
  return deleteStatement.run(Number(id)).changes > 0;
}

module.exports = { KINDS, listCatalog, listPublicCatalog, getCatalogItem, saveCatalogItem, deleteCatalogItem };
