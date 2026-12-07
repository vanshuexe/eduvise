#!/usr/bin/env node
'use strict';

/**
 * Deletes enquiry records older than the retention period stated in the
 * privacy notice. Run monthly from cron / Task Scheduler.
 *
 *   npm run prune-enquiries
 *   npm run prune-enquiries -- --months 24 --dry-run
 */

const { db, close } = require('../src/db');

function readArg(name) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return undefined;
  const value = process.argv[index + 1];
  return value && !value.startsWith('--') ? value : true;
}

const months = Number(readArg('months') || 24);
const dryRun = process.argv.includes('--dry-run');

if (!Number.isFinite(months) || months < 1) {
  console.error('Provide a positive number of months, e.g. --months 24');
  process.exit(1);
}

const cutoff = new Date();
cutoff.setMonth(cutoff.getMonth() - months);
const cutoffIso = cutoff.toISOString();

const countRow = db
  .prepare('SELECT COUNT(*) AS count FROM enquiries WHERE created_at < ?')
  .get(cutoffIso);
const count = countRow?.count || 0;

console.log(`Retention cutoff: ${cutoffIso} (${months} months)`);
console.log(`Enquiries matching: ${count}`);

if (dryRun) {
  console.log('Dry run only. Nothing was deleted.');
} else {
  const result = db.prepare('DELETE FROM enquiries WHERE created_at < ?').run(cutoffIso);
  const sessions = db.prepare('DELETE FROM sessions WHERE expires < ?').run(Date.now());
  console.log(`Deleted ${result.changes} enquir${result.changes === 1 ? 'y' : 'ies'}.`);
  console.log(`Cleared ${sessions.changes} expired session${sessions.changes === 1 ? '' : 's'}.`);
}

close();
