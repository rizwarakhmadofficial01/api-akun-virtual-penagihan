'use strict';
// Lapisan repository: seluruh akses SQL memakai parameter terikat (mencegah SQL injection).
module.exports = (db) => ({
  clients: {
    create: (name, hash) => db.prepare('INSERT INTO clients(name, api_key_hash) VALUES (?, ?)').run(name, hash).lastInsertRowid,
    byId: (id) => db.prepare('SELECT * FROM clients WHERE client_id = ?').get(id),
    setActive: (id, v) => db.prepare('UPDATE clients SET is_active = ? WHERE client_id = ?').run(v, id).changes,
  },
  customers: {
    create: (cid, name, email) => db.prepare('INSERT INTO customers(client_id, name, email) VALUES (?, ?, ?)').run(cid, name, email ?? null).lastInsertRowid,
    byId: (id) => db.prepare('SELECT * FROM customers WHERE customer_id = ?').get(id),
  },
  invoices: {
    create: (custId, amount, due) => db.prepare('INSERT INTO invoices(customer_id, amount, due_date) VALUES (?, ?, ?)').run(custId, amount, due).lastInsertRowid,
    byId: (id) => db.prepare(`SELECT i.*, c.client_id FROM invoices i JOIN customers c ON c.customer_id = i.customer_id WHERE i.invoice_id = ?`).get(id),
    setStatus: (id, s) => db.prepare('UPDATE invoices SET status = ? WHERE invoice_id = ?').run(s, id),
    summary: () => db.prepare('SELECT status, COUNT(*) AS jumlah, COALESCE(SUM(amount),0) AS total FROM invoices GROUP BY status').all(),
  },
  vas: {
    create: (invId, num, exp) => db.prepare('INSERT INTO virtual_accounts(invoice_id, va_number, expired_at) VALUES (?, ?, ?)').run(invId, num, exp).lastInsertRowid,
    byInvoice: (id) => db.prepare('SELECT * FROM virtual_accounts WHERE invoice_id = ?').get(id),
    byNumber: (n) => db.prepare('SELECT * FROM virtual_accounts WHERE va_number = ?').get(n),
  },
  payments: {
    byRef: (r) => db.prepare('SELECT * FROM payments WHERE provider_ref = ?').get(r),
    create: (vaId, amt, at, ref) => db.prepare('INSERT INTO payments(va_id, paid_amount, paid_at, provider_ref) VALUES (?, ?, ?, ?)').run(vaId, amt, at, ref).lastInsertRowid,
  },
  tx: (fn) => { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } },
});
