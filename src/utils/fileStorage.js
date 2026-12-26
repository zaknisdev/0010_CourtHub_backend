const fs = require('fs');
const path = require('path');

const UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads');
const PROFILES_DIR = path.join(UPLOADS_DIR, 'profiles');

// Nilai kolom foto_path, mis. "profiles/<uuid>.jpg" (selalu pakai "/", relatif terhadap uploads/)
const toFotoPath = (filename) => `profiles/${filename}`;

// Hapus file foto. Aman dipanggil kapan saja: path kosong atau file yang sudah tidak ada
// diabaikan, dan path di luar uploads/profiles (path traversal) ditolak.
// Tidak pernah melempar error, karena gagal menghapus file tidak boleh menggagalkan request.
const hapusFileLama = async (fotoPath) => {
  if (!fotoPath) return;

  const target = path.resolve(UPLOADS_DIR, String(fotoPath));
  if (path.dirname(target) !== PROFILES_DIR || path.basename(target).startsWith('.')) {
    console.warn('hapusFileLama: path di luar uploads/profiles diabaikan');
    return;
  }

  try {
    await fs.promises.unlink(target);
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Gagal menghapus file foto:', err);
  }
};

module.exports = { PROFILES_DIR, toFotoPath, hapusFileLama };
