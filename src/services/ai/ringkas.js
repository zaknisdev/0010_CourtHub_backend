// Menyusun input_ringkas dari baris database. Fungsi murni: tanpa database.
//
// Key berawalan "_" hanya untuk server dan tidak pernah masuk prompt:
//   _pemain: { P1: <user id> }, dipakai memetakan kode kembali saat hasil dibaca
//   _hash  : penanda cache

const crypto = require('crypto');
const { hitungReb, hitungEff, rangkum, rangkumTotal } = require('../statCalc');
const { buatPemetaan, kodeUntuk, profilAnonim } = require('./anonymizer');

const BELUM_ADA_DATA = 'belum ada data';

const tanpaTotal = ({ totals, ...rataRata }) => rataRata;

const toPertandingan = (row) => ({
  tanggal: row.Match.tanggal,
  jenis: row.Match.jenis,
  menit: row.menit,
  pts: row.poin,
  reb: hitungReb(row),
  ast: row.ast,
  stl: row.stl,
  blk: row.blk,
  tov: row.tov,
  fgm: row.fgm,
  fga: row.fga,
  tpm: row.tpm,
  tpa: row.tpa,
  ftm: row.ftm,
  fta: row.fta,
  eff: hitungEff(row),
});

// rows: statistik pemain, terbaru dulu. rowsTim: semua pemain di pertandingan yang sama.
const ringkasPemain = ({ user, rows, rowsTim, kehadiran }) => {
  const pemetaan = buatPemetaan([user.id]);
  return {
    scope: 'pemain',
    pemain: profilAnonim(user, kodeUntuk(pemetaan, user.id)),
    pertandingan: rows.map(toPertandingan).reverse(),
    rata_rata_pemain: tanpaTotal(rangkum(rows)),
    rata_rata_per_pemain_tim: tanpaTotal(rangkum(rowsTim)),
    persentase_kehadiran_30_hari: kehadiran,
    _pemain: pemetaan,
  };
};

// rows: statistik semua pemain (dengan User.posisi) di `matches`
const ringkasTim = ({ matches, rows, kehadiran }) => {
  const perPosisi = {};
  rows.forEach((row) => {
    const posisi = row.User.posisi || 'TANPA_POSISI';
    (perPosisi[posisi] = perPosisi[posisi] || []).push(row);
  });
  const jumlahHasil = (hasil) => matches.filter((match) => match.hasil === hasil).length;

  return {
    scope: 'tim',
    jumlah_pertandingan: matches.length,
    rekor: { menang: jumlahHasil('MENANG'), kalah: jumlahHasil('KALAH') },
    rata_rata_tim_per_pertandingan: tanpaTotal(
      rangkumTotal(rangkum(rows).totals, matches.length)
    ),
    rata_rata_per_pemain_menurut_posisi: Object.fromEntries(
      Object.entries(perPosisi).map(([posisi, list]) => {
        const { games, ...rataRata } = tanpaTotal(rangkum(list));
        return [posisi, { jumlah_penampilan: games, ...rataRata }];
      })
    ),
    persentase_kehadiran_rata_rata_30_hari: kehadiran,
    _pemain: {},
  };
};

// statPerUser: Map(user id -> baris statistik), kehadiran: Map(user id -> persentase)
const ringkasStarting5 = ({ match, users, statPerUser, kehadiran }) => {
  const pemetaan = buatPemetaan(users.map((user) => user.id));
  const perId = new Map(users.map((user) => [user.id, user]));
  return {
    scope: 'tim',
    jenis_pertandingan: match.jenis,
    kandidat: Object.entries(pemetaan).map(([kode, userId]) => {
      const rows = statPerUser.get(userId) || [];
      return {
        ...profilAnonim(perId.get(userId), kode),
        rata_rata: rows.length > 0 ? tanpaTotal(rangkum(rows)) : BELUM_ADA_DATA,
        persentase_kehadiran_30_hari: kehadiran.get(userId) ?? null,
      };
    }),
    _pemain: pemetaan,
  };
};

const urutkanKey = (nilai) => {
  if (Array.isArray(nilai)) return nilai.map(urutkanKey);
  if (nilai === null || typeof nilai !== 'object') return nilai;
  return Object.fromEntries(
    Object.keys(nilai)
      .sort()
      .map((key) => [key, urutkanKey(nilai[key])])
  );
};

// _pemain ikut dihitung: dua pemain tanpa data yang bertukar di roster menghasilkan angka yang
// sama, tapi hasil analisisnya menunjuk ke orang yang berbeda
const hitungHash = ({ _hash, ...input }) =>
  crypto.createHash('sha256').update(JSON.stringify(urutkanKey(input))).digest('hex');

const untukPrompt = (input) =>
  Object.fromEntries(Object.entries(input).filter(([key]) => !key.startsWith('_')));

module.exports = { ringkasPemain, ringkasTim, ringkasStarting5, hitungHash, untukPrompt };
