'use strict';
const express = require('express');
const { openDb } = require('./db');
const makeRepo = require('./repositories');
const makeServices = require('./services');
const makeMw = require('./middleware');
const spec = require('./openapi');

function createApp(dbFile) {
  const db = openDb(dbFile);
  const repo = makeRepo(db);
  const svc = makeServices(repo);
  const mw = makeMw(svc);
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb', verify: (req, _res, buf) => { req.rawBody = buf.toString('utf8'); } }));
  const wrap = (fn) => (req, res, next) => { try { fn(req, res); } catch (e) { next(e); } };
  const id = (req) => Number(req.params.id);

  app.get('/openapi.json', (_req, res) => res.json(spec));
  app.post('/auth/token', wrap((req, res) => res.status(200).json(svc.issueToken(req.body || {}))));
  app.post('/admin/clients', mw.requireAdmin, wrap((req, res) => res.status(201).json(svc.createClient(req.body || {}))));
  app.post('/admin/clients/:id/deactivate', mw.requireAdmin, wrap((req, res) => res.json(svc.deactivateClient(id(req)))));
  app.get('/reports/summary', mw.requireAdmin, wrap((_req, res) => res.json(svc.summary())));
  app.post('/customers', mw.requireClient, wrap((req, res) => res.status(201).json(svc.createCustomer(req.clientId, req.body || {}))));
  app.get('/customers/:id', mw.requireClient, wrap((req, res) => res.json(svc.getCustomer(req.clientId, id(req)))));
  app.post('/invoices', mw.requireClient, wrap((req, res) => res.status(201).json(svc.createInvoice(req.clientId, req.body || {}))));
  app.get('/invoices/:id', mw.requireClient, wrap((req, res) => res.json(svc.getInvoice(req.clientId, id(req)))));
  app.post('/virtual-accounts', mw.requireClient, wrap((req, res) => res.status(201).json(svc.createVirtualAccount(req.clientId, req.body || {}))));
  app.post('/payments/callback', mw.requireProviderSignature, wrap((req, res) => res.json(svc.processPayment(req.body || {}))));

  app.use(mw.notFound);
  app.use(mw.errorHandler);
  app.locals.db = db;
  return app;
}
module.exports = { createApp };
