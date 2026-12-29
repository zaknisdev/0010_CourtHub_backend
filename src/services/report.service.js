// Data laporan untuk ekspor CSV di aplikasi (REQ-EXP-1). Angka diambil dari service modul lain.

const attendanceService = require('./attendance.service');
const feeService = require('./fee.service');
const matchService = require('./match.service');
const statService = require('./stat.service');
const { isEmpty, filterTanggal } = require('../utils/query');

// Tiap kolom: [judul, ambil nilai dari item]. Judul dan nilainya selalu berpasangan.
const KOLOM_PRESENSI = [
  ['Nama', ({ user }) => user.nama],
  ['NIM', ({ user }) => user.nim],
  ['Angkatan', ({ user }) => user.angkatan],
  ['Posisi', ({ user }) => user.posisi],
  ['Total Sesi', ({ rekap }) => rekap.total_sesi],
  ['Hadir', ({ rekap }) => rekap.hadir],
  ['Terlambat', ({ rekap }) => rekap.terlambat],
  ['Izin', ({ rekap }) => rekap.izin],
  ['Sakit', ({ rekap }) => rekap.sakit],
  ['Alpa', ({ rekap }) => rekap.alpa],
  ['Persentase Kehadiran (%)', ({ rekap }) => rekap.persentase_kehadiran],
];

const KOLOM_IURAN = [
  ['Periode', ({ tagihan }) => tagihan.periode],
  ['Jatuh Tempo', ({ tagihan }) => tagihan.jatuh_tempo],
  ['Nama', ({ anggota }) => anggota.nama],
  ['NIM', ({ anggota }) => anggota.nim],
  ['Nominal (Rp)', ({ tagihan }) => tagihan.nominal],
  ['Status', ({ status }) => status],
  ['Metode', ({ metode }) => metode],
  ['Tanggal Bayar', ({ tanggal }) => tanggal],
  ['Diverifikasi Oleh', ({ verifier }) => verifier && verifier.nama],
];

const KOLOM_STATISTIK = [
  ['Nama', ({ user }) => user.nama],
  ['NIM', ({ user }) => user.nim],
  ['Posisi', ({ user }) => user.posisi],
  ['Games', ({ ringkasan }) => ringkasan.games],
  ['PPG', ({ ringkasan }) => ringkasan.ppg],
  ['RPG', ({ ringkasan }) => ringkasan.rpg],
  ['APG', ({ ringkasan }) => ringkasan.apg],
  ['SPG', ({ ringkasan }) => ringkasan.spg],
  ['BPG', ({ ringkasan }) => ringkasan.bpg],
  ['FG%', ({ ringkasan }) => ringkasan.fg_pct],
  ['3PT%', ({ ringkasan }) => ringkasan.tp_pct],
  ['FT%', ({ ringkasan }) => ringkasan.ft_pct],
  ['EFF', ({ ringkasan }) => ringkasan.eff],
  ['Total Poin', ({ ringkasan }) => ringkasan.totals.poin],
];

// Sel tanpa nilai berisi "", supaya tidak tertulis "null" di CSV
const buatLaporan = (jenis, { dari, sampai }, kolom, items, ringkasan) => ({
  jenis,
  periode: { dari, sampai },
  dibuat_pada: new Date().toISOString(),
  kolom: ['No', ...kolom.map(([judul]) => judul)],
  baris: items.map((item, i) => [i + 1, ...kolom.map(([, ambil]) => ambil(item) ?? '')]),
  ringkasan,
});

const attendance = async ({ dari, sampai }) => {
  const periode = { dari, sampai };
  const { items, ...ringkasan } = await attendanceService.rekapTim(periode);
  return buatLaporan('PRESENSI', periode, KOLOM_PRESENSI, items, ringkasan);
};

const fees = async ({ dari, sampai }) => {
  const periode = { dari, sampai };
  const [pembayaran, rekap] = await Promise.all([
    feeService.listPembayaran(periode),
    feeService.recap(periode),
  ]);
  const { total_tagihan, total_terbayar, total_tunggakan, persentase_terbayar } = rekap;
  return buatLaporan('IURAN', periode, KOLOM_IURAN, pembayaran, {
    total_tagihan,
    total_terbayar,
    total_tunggakan,
    persentase_terbayar,
  });
};

// Memuat juga pemain yang kini nonaktif, supaya poin tim di periode itu tetap utuh
const stats = async ({ dari, sampai, jenis }) => {
  const periode = { dari, sampai };
  const where = { tanggal: filterTanggal(periode), ...(isEmpty(jenis) ? {} : { jenis }) };
  const [pemain, rekor] = await Promise.all([
    statService.ringkasanPerPemain({}, { ...where, status: 'SELESAI' }),
    matchService.hitungRekor(where),
  ]);
  return buatLaporan('STATISTIK', periode, KOLOM_STATISTIK, pemain, {
    jumlah_pertandingan: rekor.total_selesai,
    menang: rekor.menang,
    kalah: rekor.kalah,
  });
};

module.exports = { attendance, fees, stats };
