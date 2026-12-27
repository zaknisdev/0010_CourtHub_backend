const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const AppError = require('../utils/AppError');

const MAX_SIZE = 2 * 1024 * 1024; // 2 MB

const getExt = (file) => path.extname(file.originalname).toLowerCase();

// Middleware upload satu gambar ke `dir` dengan nama <uuid>.<ext>.
//   field     : nama field multipart
//   nama      : sebutan file di pesan error, mis. "foto"
//   format    : mimetype yang diterima beserta ekstensi yang cocok
//   teksFormat: daftar format untuk pesan error
//
// Pakai setelah authenticate/authorize, supaya file dari request tanpa hak tidak ikut tersimpan.
// Error multer (mis. LIMIT_FILE_SIZE) diterjemahkan di errorHandler.
const buatUploadGambar = ({ dir, field, nama, format, teksFormat }) => {
  const storage = multer.diskStorage({
    destination: (req, file, cb) => fs.mkdir(dir, { recursive: true }, (err) => cb(err, dir)),
    // Nama asli dari client tidak dipakai, hanya ekstensinya (sudah dicek di fileFilter)
    filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}${getExt(file)}`),
  });

  const fileFilter = (req, file, cb) => {
    const allowedExt = format[file.mimetype] || [];
    if (!allowedExt.includes(getExt(file))) {
      return cb(AppError.badRequest(`Format ${nama} harus ${teksFormat}`));
    }
    return cb(null, true);
  };

  const upload = multer({ storage, fileFilter, limits: { fileSize: MAX_SIZE, files: 1 } }).single(
    field
  );

  return (req, res, next) =>
    upload(req, res, (err) => {
      // Form multipart rusak dilaporkan sebagai Error biasa tanpa `code` (error disk punya `code`)
      if (err && !err.code && !(err instanceof AppError)) {
        return next(AppError.badRequest(`Upload ${nama} tidak valid`));
      }
      if (err instanceof multer.MulterError) err.upload = { field, nama };
      if (err) return next(err);
      if (!req.file) {
        return next(AppError.badRequest(`${nama[0].toUpperCase()}${nama.slice(1)} wajib dipilih`));
      }
      return next();
    });
};

module.exports = buatUploadGambar;
