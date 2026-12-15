const { error } = require('../utils/response');

// Express mengenali error handler dari 4 parameter, jadi `next` harus tetap ada.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  // Unique constraint (dicek lebih dulu karena turunan dari ValidationError)
  if (err.name === 'SequelizeUniqueConstraintError') {
    const details = (err.errors || []).map((e) => ({ field: e.path, message: e.message }));
    return error(res, 'Data sudah ada (duplikat)', 409, details);
  }

  // Validasi model Sequelize
  if (err.name === 'SequelizeValidationError') {
    const details = (err.errors || []).map((e) => ({ field: e.path, message: e.message }));
    return error(res, 'Validasi gagal', 400, details);
  }

  // Body JSON tidak valid
  if (err.type === 'entity.parse.failed') {
    return error(res, 'Format JSON tidak valid', 400);
  }

  const status = err.status || err.statusCode || 500;
  if (status >= 500) {
    console.error(err);
  }

  const message =
    status >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal Server Error'
      : err.message || 'Internal Server Error';

  return error(res, message, status);
};

module.exports = errorHandler;
