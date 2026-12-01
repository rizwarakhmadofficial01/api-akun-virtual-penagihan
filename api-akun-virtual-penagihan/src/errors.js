'use strict';
class ApiError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
const bad = (m) => new ApiError(422, 'VALIDATION_ERROR', m);
const unauthorized = (m = 'Autentikasi gagal') => new ApiError(401, 'UNAUTHORIZED', m);
const notFound = (m = 'Data tidak ditemukan') => new ApiError(404, 'NOT_FOUND', m);
const conflict = (m) => new ApiError(409, 'CONFLICT', m);
module.exports = { ApiError, bad, unauthorized, notFound, conflict };
