'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { start } = require('./helpers');
const spec = require('../src/openapi');
let h;
before(async () => { h = await start(); });
after(() => h.close());
const due = () => new Date(Date.now() + 7 * 864e5).toISOString();

test('NF-S1 NFR-02 endpoint terproteksi menolak akses tanpa token (401)', async () => {
  const targets = [['POST', '/customers'], ['GET', '/customers/1'], ['POST', '/invoices'], ['GET', '/invoices/1'], ['POST', '/virtual-accounts']];
  for (const [m, p] of targets) assert.equal((await h.call(m, p, { body: m === 'POST' ? {} : undefined })).status, 401, `${m} ${p}`);
  for (const p of ['/reports/summary']) assert.equal((await h.call('GET', p)).status, 401);
  assert.equal((await h.call('POST', '/admin/clients', { body: { name: 'x' } })).status, 401);
});
test('NF-S2 NFR-02 token yang dimodifikasi ditolak (401)', async () => {
  const { token } = await h.setup();
  const bad = token.slice(0, -4) + (token.endsWith('AAAA') ? 'BBBB' : 'AAAA');
  assert.equal((await h.call('GET', '/invoices/1', { token: bad })).status, 401);
});
test('NF-S3 NFR-02 API key tersimpan sebagai hash, bukan teks asli', async () => {
  const c = await h.newClient('Klien Hash');
  const row = h.app.locals.db.prepare('SELECT api_key_hash FROM clients WHERE client_id = ?').get(c.client_id);
  assert.ok(!row.api_key_hash.includes(c.api_key)); assert.match(row.api_key_hash, /^[0-9a-f]{32}:[0-9a-f]{64}$/);
});
test('NF-S4 NFR-02 masukan injeksi SQL disimpan sebagai teks dan tabel tetap utuh', async () => {
  const { token } = await h.setup();
  const evil = "Robert'); DROP TABLE customers;--";
  const r = await h.call('POST', '/customers', { token, body: { name: evil } });
  assert.equal(r.status, 201);
  const row = h.app.locals.db.prepare('SELECT name FROM customers WHERE customer_id = ?').get(r.body.customer_id);
  assert.equal(row.name, evil);
  assert.ok(h.app.locals.db.prepare("SELECT name FROM sqlite_master WHERE name='customers'").get());
});
test('NF-S5 NFR-02 callback dengan tanda tangan salah ditolak (401)', async () => {
  const r = await h.callback({ va_number: '1', paid_amount: 1, provider_ref: 'X' }, 'rahasia-salah');
  assert.equal(r.status, 401);
});
test('NF-S6 NFR-02 klien tidak dapat membaca tagihan milik klien lain (404)', async () => {
  const a = await h.setup(); const b = await h.setup();
  const inv = (await h.call('POST', '/invoices', { token: a.token, body: { customer_id: a.cust.customer_id, amount: 10000, due_date: due() } })).body;
  assert.equal((await h.call('GET', `/invoices/${inv.invoice_id}`, { token: b.token })).status, 404);
});
test('NF-U1 NFR-03 seluruh rute terdaftar terdokumentasi di OpenAPI', () => {
  const routes = [];
  for (const l of h.app._router.stack) if (l.route) for (const m of Object.keys(l.route.methods)) routes.push([m, l.route.path.replace(/:(\w+)/g, '{$1}')]);
  const documented = routes.filter(([m, p]) => p !== '/openapi.json');
  for (const [m, p] of documented) assert.ok(spec.paths[p] && spec.paths[p][m], `tidak terdokumentasi: ${m.toUpperCase()} ${p}`);
  assert.equal(documented.length, 10);
});
test('NF-U2 NFR-03 format kesalahan seragam (JSON dengan error.code dan error.message)', async () => {
  const rs = [await h.call('GET', '/tidak-ada'), await h.call('POST', '/auth/token', { raw: '{rusak' }), await h.call('POST', '/auth/token', { body: {} })];
  for (const r of rs) { assert.match(r.type, /application\/json/); assert.ok(r.body.error.code && r.body.error.message); }
});
test('NF-R1 NFR-04 respons sukses dan gagal selalu berformat JSON', async () => {
  const c = await h.newClient();
  const t = await h.call('POST', '/auth/token', { body: { client_id: c.client_id, api_key: c.api_key } });
  const f = await h.call('POST', '/auth/token', { body: { client_id: c.client_id, api_key: 'x' } });
  assert.match(t.type, /application\/json/); assert.match(f.type, /application\/json/);
});
