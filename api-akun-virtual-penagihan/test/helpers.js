'use strict';
const { createApp } = require('../src/app');
const config = require('../src/config');
const sec = require('../src/security');

async function start() {
  const app = createApp(':memory:');
  const server = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, { body, token, headers = {}, raw } = {}) => {
    const h = { ...headers };
    let payload;
    if (raw !== undefined) { payload = raw; h['content-type'] = 'application/json'; }
    else if (body !== undefined) { payload = JSON.stringify(body); h['content-type'] = 'application/json'; }
    if (token) h.authorization = `Bearer ${token}`;
    const res = await fetch(base + path, { method, headers: h, body: payload });
    let json = null; try { json = await res.json(); } catch { /* kosong */ }
    return { status: res.status, body: json, type: res.headers.get('content-type') };
  };
  const admin = { 'x-admin-key': config.adminKey };
  const newClient = async (name = 'Klien Uji') => (await call('POST', '/admin/clients', { body: { name }, headers: admin })).body;
  const tokenFor = async (c) => (await call('POST', '/auth/token', { body: { client_id: c.client_id, api_key: c.api_key } })).body.token;
  const callback = (obj, secret = config.providerSecret) => { const raw = JSON.stringify(obj); return call('POST', '/payments/callback', { raw, headers: { 'x-signature': sec.sign(raw, secret) } }); };
  const setup = async () => {
    const c = await newClient(); const token = await tokenFor(c);
    const cust = (await call('POST', '/customers', { body: { name: 'Budi Santoso', email: 'budi@example.com' }, token })).body;
    return { c, token, cust };
  };
  return { app, server, call, admin, newClient, tokenFor, callback, setup, close: () => server.close() };
}
module.exports = { start };
