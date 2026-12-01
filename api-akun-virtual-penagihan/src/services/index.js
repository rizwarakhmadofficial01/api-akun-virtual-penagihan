'use strict';
const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const config = require('../config');
const sec = require('../security');
const { bad, unauthorized, notFound, conflict } = require('../errors');

module.exports = (repo) => {
  const isInt = (v) => Number.isInteger(v);
  const nonEmpty = (v) => typeof v === 'string' && v.trim().length > 0;

  function effectiveStatus(inv) {
    if (inv.status === 'unpaid') {
      const va = repo.vas.byInvoice(inv.invoice_id);
      if (va && new Date(va.expired_at) < new Date()) { repo.invoices.setStatus(inv.invoice_id, 'expired'); return 'expired'; }
    }
    return inv.status;
  }
  function ownedInvoice(clientId, id) {
    const inv = repo.invoices.byId(id);
    if (!inv || inv.client_id !== clientId) throw notFound('Tagihan tidak ditemukan');
    return inv;
  }

  return {
    // FR-01
    issueToken({ client_id, api_key }) {
      if (!isInt(client_id) || !nonEmpty(api_key)) throw bad('client_id (angka) dan api_key wajib diisi');
      const c = repo.clients.byId(client_id);
      if (!c || !c.is_active || !sec.verifyKey(api_key, c.api_key_hash)) throw unauthorized('Kredensial tidak valid');
      const token = jwt.sign({ sub: String(c.client_id) }, config.jwtSecret, { expiresIn: config.jwtTtl, algorithm: 'HS256' });
      return { token, token_type: 'Bearer', expires_in: config.jwtTtl };
    },
    authenticate(token) {
      let p;
      try { p = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] }); } catch { throw unauthorized('Token tidak valid atau kedaluwarsa'); }
      const c = repo.clients.byId(Number(p.sub));
      if (!c || !c.is_active) throw unauthorized('Klien nonaktif');
      return c.client_id;
    },
    // FR-08
    createClient({ name }) {
      if (!nonEmpty(name)) throw bad('name wajib diisi');
      const apiKey = crypto.randomBytes(24).toString('hex');
      const id = Number(repo.clients.create(name.trim(), sec.hashKey(apiKey)));
      return { client_id: id, name: name.trim(), api_key: apiKey, catatan: 'Simpan api_key; tidak dapat ditampilkan lagi.' };
    },
    deactivateClient(id) {
      if (!repo.clients.setActive(id, 0)) throw notFound('Klien tidak ditemukan');
      return { client_id: id, is_active: false };
    },
    // FR-06
    createCustomer(clientId, { name, email }) {
      if (!nonEmpty(name)) throw bad('name wajib diisi');
      if (email !== undefined && !(typeof email === 'string' && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))) throw bad('format email tidak valid');
      const id = Number(repo.customers.create(clientId, name.trim(), email));
      return { customer_id: id, name: name.trim(), email: email ?? null };
    },
    getCustomer(clientId, id) {
      const c = repo.customers.byId(id);
      if (!c || c.client_id !== clientId) throw notFound('Pelanggan tidak ditemukan');
      return c;
    },
    // FR-02
    createInvoice(clientId, { customer_id, amount, due_date }) {
      if (!isInt(customer_id)) throw bad('customer_id wajib berupa angka');
      if (!isInt(amount) || amount <= 0) throw bad('amount harus bilangan bulat lebih dari 0');
      if (!nonEmpty(due_date) || Number.isNaN(Date.parse(due_date))) throw bad('due_date harus tanggal yang valid (ISO 8601)');
      const c = repo.customers.byId(customer_id);
      if (!c || c.client_id !== clientId) throw notFound('Pelanggan tidak ditemukan');
      const id = Number(repo.invoices.create(customer_id, amount, due_date));
      return { invoice_id: id, customer_id, amount, due_date, status: 'unpaid' };
    },
    // FR-04
    getInvoice(clientId, id) {
      const inv = ownedInvoice(clientId, id);
      const status = effectiveStatus(inv);
      const va = repo.vas.byInvoice(id);
      return { invoice_id: inv.invoice_id, customer_id: inv.customer_id, amount: inv.amount, due_date: inv.due_date, status, va_number: va ? va.va_number : null };
    },
    // FR-03
    createVirtualAccount(clientId, { invoice_id }) {
      if (!isInt(invoice_id)) throw bad('invoice_id wajib berupa angka');
      const inv = ownedInvoice(clientId, invoice_id);
      if (effectiveStatus(inv) !== 'unpaid') throw conflict('Tagihan tidak berstatus unpaid');
      if (repo.vas.byInvoice(invoice_id)) throw conflict('Tagihan sudah memiliki akun virtual');
      const number = config.vaPrefix + String(inv.client_id).padStart(3, '0') + String(invoice_id).padStart(7, '0');
      const exp = new Date(Date.now() + config.vaTtlHours * 3600e3).toISOString();
      repo.vas.create(invoice_id, number, exp);
      return { invoice_id, va_number: number, expired_at: exp };
    },
    // FR-05 (idempoten berdasarkan provider_ref)
    processPayment({ va_number, paid_amount, provider_ref }) {
      if (!nonEmpty(va_number) || !isInt(paid_amount) || !nonEmpty(provider_ref)) throw bad('va_number, paid_amount, provider_ref wajib diisi');
      const prev = repo.payments.byRef(provider_ref);
      if (prev) return { status: 'already_processed', provider_ref };
      const va = repo.vas.byNumber(va_number);
      if (!va) throw notFound('Akun virtual tidak ditemukan');
      const inv = repo.invoices.byId(va.invoice_id);
      if (paid_amount !== inv.amount) throw bad('Nominal pembayaran tidak sesuai tagihan');
      if (new Date(va.expired_at) < new Date()) throw conflict('Akun virtual sudah kedaluwarsa');
      repo.tx(() => { repo.payments.create(va.va_id, paid_amount, new Date().toISOString(), provider_ref); repo.invoices.setStatus(inv.invoice_id, 'paid'); });
      return { status: 'processed', invoice_id: inv.invoice_id };
    },
    // FR-07
    summary() {
      const base = { unpaid: { jumlah: 0, total: 0 }, paid: { jumlah: 0, total: 0 }, expired: { jumlah: 0, total: 0 } };
      for (const r of repo.invoices.summary()) base[r.status] = { jumlah: r.jumlah, total: r.total };
      return base;
    },
  };
};
