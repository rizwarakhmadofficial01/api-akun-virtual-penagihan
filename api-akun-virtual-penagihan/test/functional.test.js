'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { start } = require('./helpers');
let h;
before(async () => { h = await start(); });
after(() => h.close());
const due = () => new Date(Date.now() + 7 * 864e5).toISOString();

test('TC-01 FR-01 token diterbitkan untuk API key valid', async () => {
  const c = await h.newClient();
  const r = await h.call('POST', '/auth/token', { body: { client_id: c.client_id, api_key: c.api_key } });
  assert.equal(r.status, 200); assert.ok(r.body.token); assert.equal(r.body.token_type, 'Bearer');
});
test('TC-02 FR-01 API key salah ditolak (401)', async () => {
  const c = await h.newClient();
  const r = await h.call('POST', '/auth/token', { body: { client_id: c.client_id, api_key: 'salah' } });
  assert.equal(r.status, 401); assert.equal(r.body.error.code, 'UNAUTHORIZED');
});
test('TC-03 FR-02 tagihan valid dibuat dengan status unpaid (201)', async () => {
  const { token, cust } = await h.setup();
  const r = await h.call('POST', '/invoices', { token, body: { customer_id: cust.customer_id, amount: 150000, due_date: due() } });
  assert.equal(r.status, 201); assert.equal(r.body.status, 'unpaid'); assert.ok(r.body.invoice_id);
});
test('TC-04 FR-02 nominal 0 ditolak (422)', async () => {
  const { token, cust } = await h.setup();
  const r = await h.call('POST', '/invoices', { token, body: { customer_id: cust.customer_id, amount: 0, due_date: due() } });
  assert.equal(r.status, 422); assert.equal(r.body.error.code, 'VALIDATION_ERROR');
});
test('TC-05 FR-03 akun virtual unik diterbitkan untuk tagihan unpaid (201)', async () => {
  const { token, cust } = await h.setup();
  const inv = (await h.call('POST', '/invoices', { token, body: { customer_id: cust.customer_id, amount: 100000, due_date: due() } })).body;
  const r = await h.call('POST', '/virtual-accounts', { token, body: { invoice_id: inv.invoice_id } });
  assert.equal(r.status, 201); assert.match(r.body.va_number, /^\d{15}$/);
  const inv2 = (await h.call('POST', '/invoices', { token, body: { customer_id: cust.customer_id, amount: 100000, due_date: due() } })).body;
  const r2 = await h.call('POST', '/virtual-accounts', { token, body: { invoice_id: inv2.invoice_id } });
  assert.notEqual(r.body.va_number, r2.body.va_number);
});
test('TC-06 FR-03 akun virtual kedua untuk tagihan yang sama ditolak (409)', async () => {
  const { token, cust } = await h.setup();
  const inv = (await h.call('POST', '/invoices', { token, body: { customer_id: cust.customer_id, amount: 100000, due_date: due() } })).body;
  await h.call('POST', '/virtual-accounts', { token, body: { invoice_id: inv.invoice_id } });
  const r = await h.call('POST', '/virtual-accounts', { token, body: { invoice_id: inv.invoice_id } });
  assert.equal(r.status, 409);
});
test('TC-07 FR-04 status tagihan dapat dilihat (200)', async () => {
  const { token, cust } = await h.setup();
  const inv = (await h.call('POST', '/invoices', { token, body: { customer_id: cust.customer_id, amount: 250000, due_date: due() } })).body;
  const va = (await h.call('POST', '/virtual-accounts', { token, body: { invoice_id: inv.invoice_id } })).body;
  const r = await h.call('GET', `/invoices/${inv.invoice_id}`, { token });
  assert.equal(r.status, 200); assert.equal(r.body.status, 'unpaid'); assert.equal(r.body.va_number, va.va_number);
});
test('TC-08 FR-05 callback valid mengubah status menjadi paid', async () => {
  const { token, cust } = await h.setup();
  const inv = (await h.call('POST', '/invoices', { token, body: { customer_id: cust.customer_id, amount: 175000, due_date: due() } })).body;
  const va = (await h.call('POST', '/virtual-accounts', { token, body: { invoice_id: inv.invoice_id } })).body;
  const r = await h.callback({ va_number: va.va_number, paid_amount: 175000, provider_ref: 'REF-TC08' });
  assert.equal(r.status, 200); assert.equal(r.body.status, 'processed');
  assert.equal((await h.call('GET', `/invoices/${inv.invoice_id}`, { token })).body.status, 'paid');
});
test('TC-09 FR-05 callback ganda tidak mencatat pembayaran dua kali', async () => {
  const { token, cust } = await h.setup();
  const inv = (await h.call('POST', '/invoices', { token, body: { customer_id: cust.customer_id, amount: 90000, due_date: due() } })).body;
  const va = (await h.call('POST', '/virtual-accounts', { token, body: { invoice_id: inv.invoice_id } })).body;
  const msg = { va_number: va.va_number, paid_amount: 90000, provider_ref: 'REF-TC09' };
  await h.callback(msg); const r2 = await h.callback(msg);
  assert.equal(r2.status, 200); assert.equal(r2.body.status, 'already_processed');
  const n = h.app.locals.db.prepare('SELECT COUNT(*) AS n FROM payments WHERE provider_ref = ?').get('REF-TC09').n;
  assert.equal(n, 1);
});
test('TC-10 FR-07 rekap per status sesuai data uji', async () => {
  const h2 = await start();
  try {
    const { token, cust } = await h2.setup();
    const mk = async (amt) => (await h2.call('POST', '/invoices', { token, body: { customer_id: cust.customer_id, amount: amt, due_date: due() } })).body;
    const a = await mk(100000); await mk(50000); await mk(25000);
    const va = (await h2.call('POST', '/virtual-accounts', { token, body: { invoice_id: a.invoice_id } })).body;
    await h2.callback({ va_number: va.va_number, paid_amount: 100000, provider_ref: 'REF-TC10' });
    const r = await h2.call('GET', '/reports/summary', { headers: h2.admin });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.paid, { jumlah: 1, total: 100000 });
    assert.deepEqual(r.body.unpaid, { jumlah: 2, total: 75000 });
  } finally { h2.close(); }
});
test('TC-11 FR-08 klien yang dinonaktifkan tidak dapat meminta token', async () => {
  const c = await h.newClient();
  assert.equal((await h.call('POST', `/admin/clients/${c.client_id}/deactivate`, { headers: h.admin })).status, 200);
  const r = await h.call('POST', '/auth/token', { body: { client_id: c.client_id, api_key: c.api_key } });
  assert.equal(r.status, 401);
});
test('TC-12 FR-04 tagihan dengan akun virtual kedaluwarsa berstatus expired', async () => {
  const { token, cust } = await h.setup();
  const inv = (await h.call('POST', '/invoices', { token, body: { customer_id: cust.customer_id, amount: 60000, due_date: due() } })).body;
  await h.call('POST', '/virtual-accounts', { token, body: { invoice_id: inv.invoice_id } });
  h.app.locals.db.prepare('UPDATE virtual_accounts SET expired_at = ? WHERE invoice_id = ?').run(new Date(Date.now() - 1000).toISOString(), inv.invoice_id);
  const r = await h.call('GET', `/invoices/${inv.invoice_id}`, { token });
  assert.equal(r.body.status, 'expired');
});
