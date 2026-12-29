const multer = require('multer');
const AppError = require('../utils/AppError');
const { catatError } = require('../utils/log');
const { error } = require('../utils/response');

const MSG_TAK_TERDUGA = 'Terjadi kesalahan pada server';

// `upload` ({ field, nama }) dipasang oleh middlewares/uploadGambar.js
const pesanMulter = ({ code, upload: { field, nama } = { field: 'foto', nama: 'foto' } }) =>
  ({
    LIMIT_FILE_SIZE: `Ukuran ${nama} maksimal 2 MB`,
    LIMIT_FILE_COUNT: `Hanya boleh mengirim satu ${nama}`,
    LIMIT_UNEXPECTED_FILE: `Kirim satu ${nama} lewat field "${field}"`,
  })[code] || `Upload ${nama} tidak valid`;

// Error 4xx dari Express sendiri (body parser, URL rusak, file statis). Pesan aslinya berbahasa
// Inggris, jadi diganti.
const PESAN_KLIEN = {
  404: 'Data tidak ditemukan',
  413: 'Ukuran data terlalu besar (maksimal 1 MB)',
  415: 'Format data tidak didukung',
};

const detail = (err, pesan) =>
  (err.errors || []).map(({ path }) => ({ field: path, message: `${path} ${pesan}` }));

// Menerjemahkan error menjadi { status, message, data }, atau null jika tidak terduga
const terjemahkan = (err) => {
  // Dilempar dengan sengaja oleh service/middleware
  if (err instanceof AppError) {
    return { status: err.statusCode, message: err.message, data: err.data };
  }
  // Upload ditolak multer. Tipe file salah & file kosong sudah berupa AppError dari uploadGambar.
  if (err instanceof multer.MulterError) return { status: 400, message: pesanMulter(err) };

  switch (err?.name) {
    case 'SequelizeUniqueConstraintError':
      return { status: 409, message: 'Data sudah ada (duplikat)', data: detail(err, 'sudah dipakai') };
    case 'SequelizeValidationError':
      return { status: 400, message: 'Validasi gagal', data: detail(err, 'tidak valid') };
    case 'SequelizeForeignKeyConstraintError':
      return {
        status: 409,
        message: 'Data masih dipakai data lain, atau data yang dirujuk tidak ditemukan',
      };
    default:
  }

  if (err?.type === 'entity.parse.failed') return { status: 400, message: 'Format JSON tidak valid' };

  const status = err?.statusCode || err?.status;
  if (status >= 400 && status < 500) {
    return { status, message: PESAN_KLIEN[status] || 'Permintaan tidak valid' };
  }
  return null;
};

// Express mengenali error handler dari 4 parameter, jadi `next` harus tetap ada.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  const hasil = terjemahkan(err) || { status: 500, message: MSG_TAK_TERDUGA };
  // Tanpa query string: bisa memuat data pribadi yang sedang dicari
  if (hasil.status >= 500) catatError(`${req.method} ${req.baseUrl}${req.path}`, err);

  // Response sudah terkirim sebagian: putuskan, supaya client tidak menganggapnya utuh
  if (res.headersSent) return req.socket.destroy();
  return error(res, hasil.message, hasil.status, hasil.data ?? null);
};

module.exports = errorHandler;
