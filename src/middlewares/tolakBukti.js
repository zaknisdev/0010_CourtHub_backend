const path = require('path');
const notFound = require('./notFound');

// Pasang di /uploads sebelum express.static. Bukti bayar hanya boleh diambil lewat
// GET /api/fees/payments/:paymentId/bukti, yang memeriksa pemiliknya.
//
// Path didekode dan dinormalkan seperti yang dilakukan express.static, supaya variasi seperti
// /uploads/%62ukti, /uploads/profiles/..%2fbukti, atau /uploads/BUKTI (Windows tidak membedakan
// huruf besar) ikut tertolak. startsWith menutup alias NTFS, mis. "bukti::$INDEX_ALLOCATION".
const tolakBukti = (req, res, next) => {
  let tujuan;
  try {
    tujuan = decodeURIComponent(req.path);
  } catch {
    return next(); // encoding rusak: ditolak sendiri oleh express.static
  }

  // Pemisah ganda dirapikan sebelum normalize: awalan "//" dianggap path UNC di Windows, sehingga
  // "." dan ".." di belakangnya tidak diproses.
  const [folder] = path.posix
    .normalize(`/${tujuan}`.replace(/[\\/]+/g, '/'))
    .split('/')
    .filter(Boolean);
  if (folder && folder.toLowerCase().startsWith('bukti')) return notFound(req, res, next);
  return next();
};

module.exports = tolakBukti;
