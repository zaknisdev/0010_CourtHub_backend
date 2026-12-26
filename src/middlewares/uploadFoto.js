const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const AppError = require('../utils/AppError');
const { PROFILES_DIR } = require('../utils/fileStorage');

const MAX_SIZE = 2 * 1024 * 1024; // 2 MB

// Mimetype yang diterima beserta ekstensi yang cocok
const FORMAT_FOTO = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

const getExt = (file) => path.extname(file.originalname).toLowerCase();

const storage = multer.diskStorage({
  destination: (req, file, cb) =>
    fs.mkdir(PROFILES_DIR, { recursive: true }, (err) => cb(err, PROFILES_DIR)),
  // Nama asli dari client tidak dipakai, hanya ekstensinya (sudah dicek di fileFilter)
  filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}${getExt(file)}`),
});

const fileFilter = (req, file, cb) => {
  const allowedExt = FORMAT_FOTO[file.mimetype] || [];
  if (!allowedExt.includes(getExt(file))) {
    return cb(AppError.badRequest('Format foto harus JPG, PNG, atau WEBP'));
  }
  return cb(null, true);
};

const upload = multer({ storage, fileFilter, limits: { fileSize: MAX_SIZE, files: 1 } }).single(
  'foto'
);

// Pakai setelah authenticate/authorize, supaya file dari request tanpa hak tidak ikut tersimpan.
// Error multer (mis. LIMIT_FILE_SIZE) diterjemahkan di errorHandler.
const uploadFoto = (req, res, next) =>
  upload(req, res, (err) => {
    // Form multipart rusak dilaporkan sebagai Error biasa tanpa `code` (error disk punya `code`)
    if (err && !err.code && !(err instanceof AppError)) {
      return next(AppError.badRequest('Upload foto tidak valid'));
    }
    if (err) return next(err);
    if (!req.file) return next(AppError.badRequest('Foto wajib dipilih'));
    return next();
  });

module.exports = uploadFoto;
