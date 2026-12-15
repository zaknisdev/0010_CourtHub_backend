const AppError = require('../utils/AppError');

// Validasi input sederhana tanpa library tambahan.
//
// Pemakaian:
//   validate({
//     email: [rules.required(), rules.email()],
//     password: [rules.required(), rules.minLength(8)],
//   })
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

  string: (message = 'harus berupa teks') => (value) =>
    typeof value === 'string' ? null : message,

  email: (message = 'tidak valid') => (value) =>
    typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? null : message,

  minLength: (min, message = `minimal ${min} karakter`) => (value) =>
    String(value).length >= min ? null : message,

  maxLength: (max, message = `maksimal ${max} karakter`) => (value) =>
    String(value).trim().length <= max ? null : message,

  matches: (regex, message = 'format tidak valid') => (value) =>
    regex.test(String(value).trim()) ? null : message,

  sameAs: (otherField, message = `harus sama dengan ${otherField}`) => (value, body) =>
    value === body[otherField] ? null : message,
};

const validate = (schema) => (req, res, next) => {
  // Di Express 5, req.body undefined jika request tidak punya body JSON
  const body = req.body && typeof req.body === 'object' ? req.body : {};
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

  req.body = body;
  return next();
};

module.exports = { validate, rules };
