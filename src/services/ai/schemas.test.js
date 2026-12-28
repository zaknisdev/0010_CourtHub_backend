const { test } = require('node:test');
const assert = require('node:assert/strict');
const { jawabanMock } = require('./aiMock');
const { validasiHasil } = require('./schemas');

const KODE = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'];
const contoh = (tipe) => jawabanMock({ tipe, kodeKandidat: KODE });
const ditolak = (tipe, ubah, pola) => {
  const json = contoh(tipe);
  ubah(json);
  const { hasil, kesalahan } = validasiHasil(tipe, json, KODE);
  assert.equal(hasil, undefined);
  assert.match(kesalahan, pola);
};

for (const tipe of ['EVALUASI', 'LATIHAN', 'STARTING5']) {
  test(`${tipe}: respons tiruan valid, field tambahan dibuang`, () => {
    const { hasil } = validasiHasil(tipe, { ...contoh(tipe), ekstra: 1 }, KODE);
    assert.deepEqual(hasil, contoh(tipe));
  });
  test(`${tipe}: bukan objek atau kosong ditolak`, () => {
    [null, [], 'teks', {}].forEach((json) =>
      assert.ok(validasiHasil(tipe, json, KODE).kesalahan)
    );
  });
}

test('EVALUASI: jumlah butir dan arah tren', () => {
  ditolak('EVALUASI', (j) => { j.kekuatan = ['satu']; }, /kekuatan/);
  ditolak('EVALUASI', (j) => { j.kelemahan = Array(6).fill('x'); }, /kelemahan/);
  ditolak('EVALUASI', (j) => { j.tren.arah = 'membaik'; }, /tren\.arah/);
  ditolak('EVALUASI', (j) => { j.ringkasan = ' '; }, /ringkasan/);
});

test('LATIHAN: batas frekuensi, durasi, dan jumlah latihan', () => {
  ditolak('LATIHAN', (j) => { j.frekuensi_per_minggu = 8; }, /frekuensi_per_minggu/);
  ditolak('LATIHAN', (j) => { j.program[0].latihan[0].durasi_menit = 4; }, /program\.0\.latihan\.0\.durasi_menit/);
  ditolak('LATIHAN', (j) => { j.program[0].latihan[0].durasi_menit = '20'; }, /durasi_menit/);
  ditolak('LATIHAN', (j) => { j.program[0].latihan = []; }, /latihan/);
  ditolak('LATIHAN', (j) => { j.fokus = []; }, /fokus/);
});

test('STARTING5: tepat 5 pemain unik dari kandidat', () => {
  ditolak('STARTING5', (j) => { j.lineup.pop(); }, /lineup/);
  ditolak('STARTING5', (j) => { j.lineup.push({ ...j.lineup[0], pemain: 'P6' }); }, /lineup/);
  ditolak('STARTING5', (j) => { j.lineup[1].pemain = 'P1'; }, /tidak boleh berulang/);
  ditolak('STARTING5', (j) => { j.lineup[0].pemain = 'P9'; }, /lineup\.0\.pemain/);
  ditolak('STARTING5', (j) => { j.lineup[0].posisi = 'Guard'; }, /lineup\.0\.posisi/);
});
