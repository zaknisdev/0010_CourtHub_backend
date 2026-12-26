const AppError = require('../utils/AppError');

// Validasi input sederhana tanpa library tambahan.
//
// Pemakaian:
//   validate({
//     email: [rules.required(), rules.email()],
//     password: [rules.required(), rules.minLength(8)],
//   })
//   validate(schema, 'query') untuk query string (default: 'body')
//
// Setiap rule adalah fungsi (value, body) => pesan error (string) atau null.
// Rule selain `required` dilewati jika nilainya kosong, jadi field opsional
// cukup tidak diberi `required`. Hanya error pertama per field yang dilaporkan.
// Jika gagal -> 400 { success: false, message: 'Validasi gagal', data: [{ field, message }] }

const isEmpty = (value) =>
  value === undefined || value === null || (typeof value === 'string' && value.trim() === '');

const rules = {
  required: (message = 'wajib diisi') => {
    const rule = (value) => (isEmpty(value) ? message : null);
    rule.isRequired = true;
    return rule;
  },

  // Untuk update parsial: field boleh tidak dikirim, tapi kalau dikirim tidak boleh kosong
  notEmpty: (message = 'tidak boleh kosong') => {
    const rule = (value) => (value !== undefined && isEmpty(value) ? message : null);
    rule.isRequired = true;
    return rule;
  },

  oneOf: (values, message = `harus salah satu dari: ${values.join(', ')}`) => (value) =>
    values.includes(value) ? null : message,

  string: (message = 'harus berupa teks') => (value) =>
    typeof value === 'string' ? null : message,

  email: (message = 'tidak valid') => (value) =>
    typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? null : message,

  minLength: (min, message = `minimal ${min} karakter`) => (value) =>
    String(value).length >= min ? null : message,

  maxLength: (max, message = `maksimal ${max} karakter`) => (value) =>
    String(value).trim().length <= max ? null : message,

  // Panjang dalam byte UTF-8, bukan karakter (é = 2 byte, emoji = 4 byte)
  maxBytes: (max, message = `maksimal ${max} byte`) => (value) =>
    Buffer.byteLength(String(value), 'utf8') <= max ? null : message,

  matches: (regex, message = 'format tidak valid') => (value) =>
    regex.test(String(value).trim()) ? null : message,

  sameAs: (otherField, message = `harus sama dengan ${otherField}`) => (value, body) =>
    value === body[otherField] ? null : message,
};

const validate = (schema, source = 'body') => (req, res, next) => {
  // Di Express 5, req.body undefined jika request tidak punya body JSON
  const body = req[source] && typeof req[source] === 'object' ? req[source] : {};
  const errors = [];

  for (const [field, fieldRules] of Object.entries(schema)) {
    const value = body[field];
    for (const rule of fieldRules) {
      if (!rule.isRequired && isEmpty(value)) continue;
      const message = rule(value, body);
      if (message) {
        errors.push({ field, message: `${field} ${message}` });
        break;
      }
    }
  }

  if (errors.length > 0) {
    throw AppError.badRequest('Validasi gagal', errors);
  }

  // req.query di Express 5 hanya getter, jadi hanya body yang ditulis balik
  if (source === 'body') req.body = body;
  return next();
};

// Menolak body yang memuat field di luar daftar, atau yang tidak memuat satu pun.
// Pakai sebelum validate() jika field lain harus ditolak, bukan sekadar diabaikan.
const onlyFields = (allowed) => (req, res, next) => {
  const fields = Object.keys(req.body || {});
  const terlarang = fields.filter((field) => !allowed.includes(field));

  if (terlarang.length > 0) {
    throw AppError.badRequest(`Field berikut tidak boleh diubah: ${terlarang.join(', ')}`);
  }
  if (fields.length === 0) {
    throw AppError.badRequest(`Isi minimal salah satu field: ${allowed.join(', ')}`);
  }
  return next();
};

module.exports = { onlyFields, validate, rules };
