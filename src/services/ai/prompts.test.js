const { test } = require('node:test');
const assert = require('node:assert/strict');
const { STAT_COLUMNS } = require('../statCalc');
const { buatPemetaan, kodeUntuk, profilAnonim, kodeKeNama } = require('./anonymizer');
const { buatPrompt } = require('./prompts');
const { ringkasPemain, ringkasTim, ringkasStarting5, hitungHash } = require('./ringkas');

// Baris user lengkap, seolah-olah semua kolom ikut terbaca dari database
const buatUser = (id, posisi) => ({
  id,
  nama: `Zulfikar Rahasia${id}`,
  nim: `202401409${id}`,
  email: `zulfikar${id}@contoh.test`,
  no_hp: `08123450${id}`,
  password_hash: `hash-rahasia-${id}`,
  foto_path: `profiles/foto-${id}.png`,
  nomor_punggung: 77,
  posisi,
  tinggi_cm: 180,
  angkatan: 2024,
});
const USERS = [903, 901, 905, 902, 904, 906].map((id, i) =>
  buatUser(id, ['PG', 'SG', 'SF', 'PF', 'C', null][i])
);
const match = (i) => ({
  id: 5000 + i,
  tanggal: `2026-11-0${i}`,
  jenis: 'LIGA',
  lawan: 'Lawan Rahasia',
  lokasi: 'Lokasi Rahasia',
  hasil: i === 1 ? 'KALAH' : 'MENANG',
});
const baris = (user, i) => ({
  ...Object.fromEntries(STAT_COLUMNS.map((f) => [f, 1])),
  poin: 10 + i,
  user_id: user.id,
  match_id: 5000 + i,
  Match: match(i),
  User: user,
});
const rows = [3, 2, 1].map((i) => baris(USERS[0], i));
const semuaRows = USERS.flatMap((user) => [3, 2, 1].map((i) => baris(user, i)));

const INPUT = {
  EVALUASI: ringkasPemain({ user: USERS[0], rows, rowsTim: semuaRows, kehadiran: 80 }),
  LATIHAN: ringkasPemain({ user: USERS[0], rows, rowsTim: semuaRows, kehadiran: null }),
  'LATIHAN tim': ringkasTim({ matches: [3, 2, 1].map(match), rows: semuaRows, kehadiran: 75.5 }),
  STARTING5: ringkasStarting5({
    match: match(4),
    users: USERS,
    statPerUser: new Map([[901, [baris(USERS[1], 1)]]]),
    kehadiran: new Map([[901, 50]]),
  }),
};

test('kode mengikuti urutan user id dan bisa dibalik', () => {
  const pemetaan = buatPemetaan([30, 4, 100, 4]);
  assert.deepEqual(pemetaan, { P1: 4, P2: 30, P3: 100 });
  assert.equal(kodeUntuk(pemetaan, 100), 'P3');
  assert.equal(kodeUntuk(pemetaan, 5), undefined);
});

test('profil anonim hanya memuat kolom yang diizinkan', () => {
  assert.deepEqual(profilAnonim(USERS[0], 'P1'), {
    kode: 'P1',
    posisi: 'PG',
    tinggi_cm: 180,
    angkatan: 2024,
  });
});

test('kode di dalam teks diganti nama secara utuh', () => {
  const nama = { P1: 'Ani', P10: 'Budi' };
  assert.equal(kodeKeNama('P1, P10, dan P2; 3P1 XP1', nama), 'Ani, Budi, dan P2; 3P1 XP1');
});

for (const [label, input] of Object.entries(INPUT)) {
  test(`prompt ${label} tidak memuat identitas pemain`, () => {
    const { system, user } = buatPrompt(label.split(' ')[0], input);
    const teks = `${system}\n${user}`;
    for (const orang of USERS) {
      const rahasia = [
        orang.nama, ...orang.nama.split(' '), orang.nim, orang.email, orang.no_hp,
        orang.password_hash, orang.foto_path, String(orang.id),
      ];
      rahasia.forEach((nilai) => assert.ok(!teks.includes(nilai), `prompt memuat "${nilai}"`));
    }
    assert.ok(!teks.includes('Rahasia'), 'nama lawan/lokasi ikut terkirim');
    assert.ok(!teks.includes('"_pemain"') && !teks.includes('"_hash"'));
    assert.match(teks, /JSON/); // syarat response_format json_object
  });
}

test('isi ringkasan pemain: urut terlama dulu, rata-rata tim dari semua pemain', () => {
  const { pertandingan, rata_rata_pemain: saya, rata_rata_per_pemain_tim: tim } = INPUT.EVALUASI;
  assert.deepEqual(pertandingan.map((p) => p.pts), [11, 12, 13]);
  assert.equal(saya.games, 3);
  assert.equal(saya.ppg, 12);
  assert.equal(tim.games, 18);
  assert.ok(!('totals' in saya));
});

test('isi ringkasan tim: rata-rata per pertandingan, per posisi, dan rekor', () => {
  const tim = INPUT['LATIHAN tim'];
  assert.equal(tim.rata_rata_tim_per_pertandingan.ppg, 72); // 6 pemain x 12
  assert.equal(tim.rata_rata_per_pemain_menurut_posisi.PG.ppg, 12);
  assert.ok(tim.rata_rata_per_pemain_menurut_posisi.TANPA_POSISI);
  assert.deepEqual(tim.rekor, { menang: 2, kalah: 1 });
});

test('starting five menandai pemain tanpa statistik', () => {
  const { kandidat, _pemain } = INPUT.STARTING5;
  assert.equal(_pemain.P1, 901);
  assert.equal(kandidat[0].rata_rata.games, 1);
  assert.equal(kandidat[0].persentase_kehadiran_30_hari, 50);
  assert.equal(kandidat[1].rata_rata, 'belum ada data');
  assert.equal(kandidat[1].persentase_kehadiran_30_hari, null);
});

test('hash tidak bergantung urutan key, tapi berubah jika data atau pemainnya berubah', () => {
  const a = { x: 1, y: { b: [1, 2], a: 2 }, _pemain: { P1: 1 } };
  assert.equal(hitungHash(a), hitungHash({ _pemain: { P1: 1 }, y: { a: 2, b: [1, 2] }, x: 1 }));
  assert.equal(hitungHash(a), hitungHash({ ...a, _hash: 'lama' }));
  assert.notEqual(hitungHash(a), hitungHash({ ...a, x: 2 }));
  assert.notEqual(hitungHash(a), hitungHash({ ...a, _pemain: { P1: 2 } }));
});
