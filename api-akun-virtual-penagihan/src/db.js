'use strict';
const { DatabaseSync } = require('node:sqlite');
const config = require('./config');

function openDb(file = config.dbFile) {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(`
  CREATE TABLE IF NOT EXISTS clients (
    client_id   INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    api_key_hash TEXT NOT NULL,
    is_active   INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS customers (
    customer_id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id   INTEGER NOT NULL REFERENCES clients(client_id),
    name        TEXT NOT NULL,
    email       TEXT
  );
  CREATE TABLE IF NOT EXISTS invoices (
    invoice_id  INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL REFERENCES customers(customer_id),
    amount      INTEGER NOT NULL CHECK (amount > 0),
    due_date    TEXT NOT NULL,
    status      TEXT NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid','paid','expired'))
  );
  CREATE TABLE IF NOT EXISTS virtual_accounts (
    va_id       INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_id  INTEGER NOT NULL UNIQUE REFERENCES invoices(invoice_id),
    va_number   TEXT NOT NULL UNIQUE,
    expired_at  TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS payments (
    payment_id   INTEGER PRIMARY KEY AUTOINCREMENT,
    va_id        INTEGER NOT NULL REFERENCES virtual_accounts(va_id),
    paid_amount  INTEGER NOT NULL,
    paid_at      TEXT NOT NULL,
    provider_ref TEXT NOT NULL UNIQUE
  );`);
  return db;
}
module.exports = { openDb };
