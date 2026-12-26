module.exports = {
  // Scan setelah jam mulai + sekian menit dicatat TERLAMBAT
  BATAS_TERLAMBAT_MENIT: 15,

  // Tanpa karakter yang mudah tertukar saat dibaca/diketik (0/O, 1/I/L)
  KODE_CHARS: 'ABCDEFGHJKMNPQRSTUVWXYZ23456789',
  KODE_LENGTH: 6,

  // Isi QR: "COURTHUB:<kode>"
  QR_PREFIX: 'COURTHUB:',

  // Rentang default rekap dan riwayat, termasuk hari ini
  REKAP_HARI: 30,
};
