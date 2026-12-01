'use strict';
// Konfigurasi dibaca dari variabel lingkungan; nilai bawaan hanya untuk pengembangan lokal.
module.exports = {
  port: Number(process.env.PORT || 3000),
  dbFile: process.env.DB_FILE || ':memory:',
  jwtSecret: process.env.JWT_SECRET || 'dev-jwt-secret-ganti-di-produksi',
  jwtTtl: process.env.JWT_TTL || '15m',
  adminKey: process.env.ADMIN_KEY || 'dev-admin-key',
  providerSecret: process.env.PROVIDER_SECRET || 'dev-provider-secret',
  vaPrefix: process.env.VA_PREFIX || '88001',
  vaTtlHours: Number(process.env.VA_TTL_HOURS || 24),
};
