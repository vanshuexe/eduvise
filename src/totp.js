'use strict';

/**
 * Minimal TOTP (RFC 6238) implementation with no external dependency.
 * Authenticator apps use SHA-1, 6 digits and a 30 second period by default.
 */

const crypto = require('node:crypto');

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const PERIOD_SECONDS = 30;
const DIGITS = 6;

function base32Encode(buffer) {
  let bits = 0;
  let value = 0;
  let output = '';

  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

function base32Decode(input) {
  const clean = String(input).toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes = [];

  for (const char of clean) {
    const index = ALPHABET.indexOf(char);
    if (index === -1) continue;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function generateSecret(size = 20) {
  return base32Encode(crypto.randomBytes(size));
}

function generateToken(secret, counter) {
  const key = base32Decode(secret);
  if (!key.length) throw new Error('Invalid TOTP secret.');

  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64BE(BigInt(counter));
  const digest = crypto.createHmac('sha1', key).update(buffer).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);

  return String(binary % 10 ** DIGITS).padStart(DIGITS, '0');
}

function currentCounter(now = Date.now()) {
  return Math.floor(now / 1000 / PERIOD_SECONDS);
}

function verify(token, secret, window = 1, now = Date.now()) {
  const candidate = String(token || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(candidate) || !secret) return false;

  const counter = currentCounter(now);
  for (let offset = -window; offset <= window; offset += 1) {
    const expected = generateToken(secret, counter + offset);
    const a = Buffer.from(candidate);
    const b = Buffer.from(expected);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) return true;
  }
  return false;
}

function otpauthUrl({ secret, email, issuer = 'Eduvise Global Admin' }) {
  const label = encodeURIComponent(`${issuer}:${email}`);
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: String(DIGITS),
    period: String(PERIOD_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

module.exports = {
  generateSecret,
  generateToken,
  verify,
  otpauthUrl,
  base32Decode,
};
