const fs = require('fs');
const path = require('path');
const { catatError } = require('./log');

const UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads');
const PROFILES_DIR = path.join(UPLOADS_DIR, 'profiles');
const BUKTI_DIR = path.join(UPLOADS_DIR, 'bukti');

// Nilai kolom foto_path / bukti_path, mis. "profiles/<uuid>.jpg" (selalu pakai "/", relatif
// terhadap uploads/)
const toFotoPath = (filename) => `profiles/${filename}`;
const toBuktiPath = (filename) => `bukti/${filename}`;

// Nama file dari path di database, atau null jika path itu tidak tepat berada di dalam `dir`
// (path traversal, subfolder, atau file tersembunyi)
const namaFileDi = (dir, filePath) => {
  const target = path.resolve(UPLOADS_DIR, String(filePath));
  const nama = path.basename(target);
  return path.dirname(target) === dir && !nama.startsWith('.') ? nama : null;
};

// Penghapus file untuk satu folder. Aman dipanggil kapan saja: path kosong atau file yang sudah
// tidak ada diabaikan, dan path di luar folder itu ditolak.
// Tidak pernah melempar error, karena gagal menghapus file tidak boleh menggagalkan request.
const buatPenghapus = (dir) => async (filePath) => {
  if (!filePath) return;

  const nama = namaFileDi(dir, filePath);
  if (!nama) {
    console.warn(`Hapus file: path di luar uploads/${path.basename(dir)} diabaikan`);
    return;
  }

  try {
    await fs.promises.unlink(path.join(dir, nama));
  } catch (err) {
    if (err.code !== 'ENOENT') catatError('Menghapus file upload', err);
  }
};

module.exports = {
  PROFILES_DIR,
  BUKTI_DIR,
  toFotoPath,
  toBuktiPath,
  namaFileBukti: (buktiPath) => (buktiPath ? namaFileDi(BUKTI_DIR, buktiPath) : null),
  hapusFileLama: buatPenghapus(PROFILES_DIR),
  hapusFileBukti: buatPenghapus(BUKTI_DIR),
};
