'use strict';
const crypto = require('node:crypto');
function hashKey(key) {
  const salt = crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(key, salt, 32).toString('hex');
  return `${salt}:${h}`;
}
function verifyKey(key, stored) {
  const [salt, h] = String(stored).split(':');
  if (!salt || !h) return false;
  const c = crypto.scryptSync(key, salt, 32);
  const s = Buffer.from(h, 'hex');
  return s.length === c.length && crypto.timingSafeEqual(s, c);
}
function sign(raw, secret) { return crypto.createHmac('sha256', secret).update(raw).digest('hex'); }
function safeEqualHex(a, b) {
  const x = Buffer.from(String(a), 'utf8'), y = Buffer.from(String(b), 'utf8');
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
module.exports = { hashKey, verifyKey, sign, safeEqualHex };
