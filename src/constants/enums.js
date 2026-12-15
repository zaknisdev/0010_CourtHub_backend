// Nilai enum yang dipakai model (validate isIn) dan nanti oleh service/controller.
// Nilai yang sama ditulis ulang di migration sebagai CHECK constraint
// (migration sengaja tidak bergantung pada file aplikasi).

module.exports = {
  ROLE: ['PENGURUS', 'ANGGOTA'],
  USER_STATUS: ['MENUNGGU', 'AKTIF', 'NONAKTIF'],
  POSISI: ['PG', 'SG', 'SF', 'PF', 'C'],
  SCHEDULE_STATUS: ['AKTIF', 'DIBATALKAN'],
  ATTENDANCE_STATUS: ['HADIR', 'TERLAMBAT', 'IZIN', 'SAKIT', 'ALPA'],
  MATCH_JENIS: ['SPARRING', 'LIGA', 'TURNAMEN'],
  MATCH_STATUS: ['TERJADWAL', 'SELESAI', 'DIBATALKAN'],
  MATCH_HASIL: ['MENANG', 'KALAH'],
  FEE_PAYMENT_STATUS: ['BELUM_BAYAR', 'MENUNGGU_VERIFIKASI', 'LUNAS'],
  METODE_BAYAR: ['TRANSFER', 'TUNAI'],
  AI_TIPE: ['EVALUASI', 'LATIHAN', 'STARTING5'],
  NOTIFICATION_TIPE: ['JADWAL', 'PENGINGAT', 'PERTANDINGAN', 'IURAN'],
  PLAYER_STAT_FIELDS: [
    'menit', 'poin', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta',
    'oreb', 'dreb', 'ast', 'stl', 'blk', 'tov',
  ],
};
