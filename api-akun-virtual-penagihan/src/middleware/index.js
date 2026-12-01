'use strict';
const config = require('../config');
const sec = require('../security');
const { ApiError, unauthorized } = require('../errors');

module.exports = (services) => ({
  requireClient(req, _res, next) {
    const h = req.get('authorization') || '';
    const m = /^Bearer (.+)$/.exec(h);
    if (!m) return next(unauthorized('Header Authorization Bearer wajib'));
    try { req.clientId = services.authenticate(m[1]); next(); } catch (e) { next(e); }
  },
  requireAdmin(req, _res, next) {
    const k = req.get('x-admin-key') || '';
    if (!sec.safeEqualHex(k, config.adminKey)) return next(unauthorized('Kunci admin tidak valid'));
    next();
  },
  requireProviderSignature(req, _res, next) {
    const given = req.get('x-signature') || '';
    const expected = sec.sign(req.rawBody || '', config.providerSecret);
    if (!sec.safeEqualHex(given, expected)) return next(unauthorized('Tanda tangan notifikasi tidak valid'));
    next();
  },
  notFound(_req, _res, next) { next(new ApiError(404, 'NOT_FOUND', 'Endpoint tidak ditemukan')); },
  errorHandler(err, _req, res, _next) {
    if (err instanceof ApiError) return res.status(err.status).json({ error: { code: err.code, message: err.message } });
    if (err && err.type === 'entity.parse.failed') return res.status(400).json({ error: { code: 'BAD_JSON', message: 'Body bukan JSON yang valid' } });
    console.error(err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan pada server' } });
  },
});
