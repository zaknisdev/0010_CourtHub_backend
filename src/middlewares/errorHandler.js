const multer = require('multer');
const AppError = require('../utils/AppError');
const { error } = require('../utils/response');

// `upload` ({ field, nama }) dipasang oleh middlewares/uploadGambar.js
const pesanMulter = ({ code, upload: { field, nama } = { field: 'foto', nama: 'foto' } }) =>
  ({
    LIMIT_FILE_SIZE: `Ukuran ${nama} maksimal 2 MB`,
    LIMIT_FILE_COUNT: `Hanya boleh mengirim satu ${nama}`,
    LIMIT_UNEXPECTED_FILE: `Kirim satu ${nama} lewat field "${field}"`,
  })[code] || `Upload ${nama} tidak valid`;

// Express mengenali error handler dari 4 parameter, jadi `next` harus tetap ada.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  // Error yang dilempar dengan sengaja oleh service/middleware
  if (err instanceof AppError) {
    if (err.statusCode >= 500) console.error(err);
    return error(res, err.message, err.statusCode, err.data);
  }

  // Upload ditolak multer. Tipe file salah & file kosong sudah berupa AppError dari uploadGambar.
  if (err instanceof multer.MulterError) {
    return error(res, pesanMulter(err), 400);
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

  const status = err.statusCode || err.status || 500;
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
