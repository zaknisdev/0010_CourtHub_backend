const test = require('node:test');
const assert = require('node:assert/strict');
const { assertStat } = require('../../../validators/stat.validators');
const { buatData } = require('./buatData');

const SEKARANG = new Date('2026-12-29T14:00:00Z'); // Selasa 21:00 WIB
const data = buatData(SEKARANG);
const jumlah = (rows, f) => rows.reduce((total, row) => total + f(row), 0);
const selesai = data.pertandingan.filter(({ match }) => match.status === 'SELESAI');

test('demo: jumlah akun, posisi merata, email/NIM/nomor punggung unik', () => {
  const anggota = data.users.filter((u) => u.role === 'ANGGOTA' && u.status === 'AKTIF');
  assert.equal(anggota.length, 15);
  assert.equal(data.users.filter((u) => u.status === 'MENUNGGU').length, 2);
  assert.equal(data.users.filter((u) => u.role === 'PENGURUS').length, 1);
  for (const posisi of ['PG', 'SG', 'SF', 'PF', 'C']) {
    assert.equal(anggota.filter((u) => u.posisi === posisi).length, 3);
  }
  for (const field of ['email', 'nim']) {
    assert.equal(new Set(data.users.map((u) => u[field])).size, data.users.length);
  }
  assert.equal(new Set(anggota.map((u) => u.nomor_punggung)).size, 15);
  assert.ok(data.users.every((u) => /^(2023|2024|2025)\d{7}$/.test(u.nim)));
  assert.ok(anggota.every((u) => u.tinggi_cm >= 165 && u.tinggi_cm <= 195));
});

test('demo: total poin pemain = skor tim = jumlah kuarter, statistik lolos validasi', () => {
  assert.equal(selesai.length, 6);
  for (const { match, roster, statistik } of selesai) {
    assert.ok(roster.length >= 10 && roster.length <= 12);
    assert.equal(new Set(roster).size, roster.length);
    assert.deepEqual(statistik.map((s) => s.email), roster);
    statistik.forEach(assertStat);
    assert.equal(jumlah(statistik, (s) => s.menit), 200);
    assert.equal(jumlah(statistik, (s) => s.poin), match.skor_tim);
    assert.equal(jumlah(match.skor_kuarter, (q) => q.tim), match.skor_tim);
    assert.equal(jumlah(match.skor_kuarter, (q) => q.lawan), match.skor_lawan);
    assert.ok(match.skor_kuarter.every((q) => q.tim >= 0 && q.lawan >= 0));
    assert.equal(match.hasil, match.skor_tim > match.skor_lawan ? 'MENANG' : 'KALAH');
  }
  assert.equal(new Set(selesai.map(({ match }) => match.hasil)).size, 2);
});

test('demo: hanya latihan yang sudah selesai yang punya sesi, kode unik', () => {
  assert.ok(data.latihan.length >= 16);
  for (const { jadwal, sesi } of data.latihan) {
    assert.equal(Boolean(sesi), new Date(`${jadwal.tanggal}T21:00+07:00`) <= SEKARANG);
    if (sesi) assert.equal(sesi.presensi.length, 16);
  }
  const kode = data.latihan.filter((l) => l.sesi).map((l) => l.sesi.kode);
  assert.equal(new Set(kode).size, kode.length);
  const status = data.latihan.flatMap((l) => (l.sesi ? l.sesi.presensi.map((p) => p.status) : []));
  assert.equal(new Set(status).size, 5);
});

test('demo: iuran campuran, tidak ada pembayaran di masa depan', () => {
  assert.equal(data.tagihan.length, 3);
  assert.ok(data.tagihan.every(({ fee }) => fee.periode.length <= 20));
  for (const { pembayaran } of data.tagihan) {
    assert.deepEqual([...new Set(pembayaran.map((p) => p.status))].sort(), ['BELUM_BAYAR', 'LUNAS']);
    assert.ok(pembayaran.every((p) => !p.tanggal || p.tanggal <= SEKARANG));
  }
  const metode = data.tagihan.flatMap(({ pembayaran }) => pembayaran.map((p) => p.metode));
  assert.ok(metode.includes('TRANSFER') && metode.includes('TUNAI'));
});
