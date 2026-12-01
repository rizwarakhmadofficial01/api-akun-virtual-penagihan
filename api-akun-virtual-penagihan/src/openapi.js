'use strict';
const err = { description: 'Kesalahan', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } };
const ok = (d) => ({ description: d, content: { 'application/json': { schema: { type: 'object' } } } });
module.exports = {
  openapi: '3.1.0',
  info: { title: 'API Integrasi Akun Virtual dan Penagihan', version: '1.0.0', description: 'Prototipe project besar Rekayasa Perangkat Lunak.' },
  components: {
    securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, adminKey: { type: 'apiKey', in: 'header', name: 'x-admin-key' }, signature: { type: 'apiKey', in: 'header', name: 'x-signature' } },
    schemas: { Error: { type: 'object', properties: { error: { type: 'object', properties: { code: { type: 'string' }, message: { type: 'string' } } } } } },
  },
  paths: {
    '/auth/token': { post: { summary: 'Meminta token akses (FR-01)', requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['client_id', 'api_key'], properties: { client_id: { type: 'integer', example: 1 }, api_key: { type: 'string' } } } } } }, responses: { 200: ok('Token diterbitkan'), 401: err, 422: err } } },
    '/customers': { post: { summary: 'Menambah pelanggan (FR-06)', security: [{ bearer: [] }], requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['name'], properties: { name: { type: 'string' }, email: { type: 'string' } } } } } }, responses: { 201: ok('Pelanggan dibuat'), 401: err, 422: err } } },
    '/customers/{id}': { get: { summary: 'Melihat pelanggan (FR-06)', security: [{ bearer: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: ok('Data pelanggan'), 401: err, 404: err } } },
    '/invoices': { post: { summary: 'Membuat tagihan (FR-02)', security: [{ bearer: [] }], requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['customer_id', 'amount', 'due_date'], properties: { customer_id: { type: 'integer' }, amount: { type: 'integer', minimum: 1 }, due_date: { type: 'string', format: 'date-time' } } } } } }, responses: { 201: ok('Tagihan dibuat'), 401: err, 404: err, 422: err } } },
    '/invoices/{id}': { get: { summary: 'Melihat status tagihan (FR-04)', security: [{ bearer: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: ok('Status tagihan'), 401: err, 404: err } } },
    '/virtual-accounts': { post: { summary: 'Menerbitkan akun virtual (FR-03)', security: [{ bearer: [] }], requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['invoice_id'], properties: { invoice_id: { type: 'integer' } } } } } }, responses: { 201: ok('Akun virtual diterbitkan'), 401: err, 404: err, 409: err, 422: err } } },
    '/payments/callback': { post: { summary: 'Menerima notifikasi pembayaran (FR-05)', security: [{ signature: [] }], requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['va_number', 'paid_amount', 'provider_ref'], properties: { va_number: { type: 'string' }, paid_amount: { type: 'integer' }, provider_ref: { type: 'string' } } } } } }, responses: { 200: ok('Notifikasi diproses'), 401: err, 404: err, 409: err, 422: err } } },
    '/reports/summary': { get: { summary: 'Rekap tagihan per status (FR-07)', security: [{ adminKey: [] }], responses: { 200: ok('Rekap'), 401: err } } },
    '/admin/clients': { post: { summary: 'Membuat klien dan API key (FR-08)', security: [{ adminKey: [] }], requestBody: { content: { 'application/json': { schema: { type: 'object', required: ['name'], properties: { name: { type: 'string' } } } } } }, responses: { 201: ok('Klien dibuat'), 401: err, 422: err } } },
    '/admin/clients/{id}/deactivate': { post: { summary: 'Menonaktifkan klien (FR-08)', security: [{ adminKey: [] }], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }], responses: { 200: ok('Klien nonaktif'), 401: err, 404: err } } },
  },
};
