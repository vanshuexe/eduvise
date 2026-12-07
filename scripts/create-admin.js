#!/usr/bin/env node
'use strict';

/**
 * Creates the owner dashboard credentials:
 *   - bcrypt password hash
 *   - TOTP secret for an authenticator app
 *   - QR code image (admin-2fa.png)
 *   - matching lines in .env
 *
 * Examples:
 *   npm run create-admin -- --email owner@example.com
 *   npm run create-admin -- --email owner@example.com --password "a long passphrase" --force
 */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const readline = require('node:readline/promises');
const { stdin, stdout } = require('node:process');
const bcrypt = require('bcryptjs');
const QRCode = require('qrcode');
const totp = require('../src/totp');

const root = path.resolve(__dirname, '..');
const envPath = path.join(root, '.env');

function readArg(name) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return undefined;
  const value = process.argv[index + 1];
  return value && !value.startsWith('--') ? value : true;
}

function envValue(value) {
  return /[\s#"']/g.test(value) ? JSON.stringify(value) : value;
}

function upsertEnv(content, key, value) {
  const line = `${key}=${envValue(value)}`;
  const pattern = new RegExp(`^${key}=.*$`, 'm');
  if (pattern.test(content)) return content.replace(pattern, line);
  const trimmed = content.replace(/\s*$/, '');
  return `${trimmed}${trimmed ? '\n' : ''}${line}\n`;
}

async function main() {
  const force = readArg('force') === true;
  let email = readArg('email');
  let password = readArg('password');

  if (email === true || (email && !String(email).includes('@'))) {
    console.error('Please provide a valid email: --email owner@example.com');
    process.exit(1);
  }

  let rl;
  if (!email || !password) {
    rl = readline.createInterface({ input: stdin, output: stdout });
  }

  if (!email) {
    email = (await rl.question('Owner email: ')).trim();
  }
  if (!password) {
    password = await rl.question('Choose a password (minimum 12 characters): ');
  }
  if (rl) rl.close();

  email = String(email).trim().toLowerCase();
  password = String(password);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('That email address does not look valid.');
    process.exit(1);
  }
  if (password.length < 12) {
    console.error('Password must be at least 12 characters. Use a long, unique passphrase.');
    process.exit(1);
  }

  if (fs.existsSync(envPath) && !force) {
    const existing = fs.readFileSync(envPath, 'utf8');
    if (/^ADMIN_EMAIL=.+$/m.test(existing)) {
      console.error(
        'Admin credentials already exist in .env. Re-run with --force to replace them (this invalidates the current authenticator setup).',
      );
      process.exit(1);
    }
  }

  const hash = await bcrypt.hash(password, 12);
  const secret = totp.generateSecret();
  const otpauth = totp.otpauthUrl({ secret, email });
  const sessionSecret = crypto.randomBytes(48).toString('hex');

  let env = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
  env = upsertEnv(env, 'ADMIN_EMAIL', email);
  env = upsertEnv(env, 'ADMIN_PASSWORD_HASH', hash);
  env = upsertEnv(env, 'ADMIN_TOTP_SECRET', secret);
  if (!/^SESSION_SECRET=.+$/m.test(env)) {
    env = upsertEnv(env, 'SESSION_SECRET', sessionSecret);
  }
  fs.writeFileSync(envPath, env, { mode: 0o600 });

  const qrPath = path.join(root, 'admin-2fa.png');
  await QRCode.toFile(qrPath, otpauth, { width: 380, margin: 2, color: { dark: '#081b3b', light: '#ffffff' } });

  console.log('\nAdmin credentials created.\n');
  console.log(`  Email:        ${email}`);
  console.log(`  Password:     (the one you entered — not stored in plain text)`);
  console.log(`  2FA secret:   ${secret}`);
  console.log(`  QR code:      ${qrPath}`);
  console.log(`  .env updated: ${envPath}`);
  console.log('\nNext steps:');
  console.log('  1. Open admin-2fa.png with your authenticator app, or enter the 2FA secret manually.');
  console.log('  2. Start the site with: npm start');
  console.log('  3. Sign in at: /admin/login');
  console.log('\nKeep the .env file and this QR code private. Never commit them to source control.');
  console.log('If you deploy elsewhere, add the same three ADMIN_* values to the hosting environment and delete admin-2fa.png.\n');
}

main().catch((error) => {
  console.error('Setup failed:', error.message);
  process.exit(1);
});
