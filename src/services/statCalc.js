// Perhitungan statistik pemain. Fungsi murni: tanpa database, tanpa Express.

const { PLAYER_STAT_FIELDS } = require('../constants/enums');

// Semua kolom angka di player_stats
const STAT_COLUMNS = [...PLAYER_STAT_FIELDS, 'pf'];

// "+ 0" mengubah -0 menjadi 0
const bulatkan = (nilai, desimal) => Math.round(nilai * 10 ** desimal) / 10 ** desimal + 0;

const rataRata = (total, games) => (games === 0 ? 0 : bulatkan(total / games, 2));

const persen = (made, attempt) => (attempt === 0 ? null : bulatkan((made * 100) / attempt, 1));

// Tembakan 3 angka sudah termasuk di fgm
const hitungPoin = ({ fgm, tpm, ftm }) => 2 * (fgm - tpm) + 3 * tpm + ftm;

const hitungReb = ({ oreb, dreb }) => oreb + dreb;

// Bisa dipakai untuk satu baris maupun jumlah banyak baris
const hitungEff = (s) =>
  s.poin + hitungReb(s) + s.ast + s.stl + s.blk - (s.fga - s.fgm) - (s.fta - s.ftm) - s.tov;

const jumlahkan = (rows) =>
  Object.fromEntries(STAT_COLUMNS.map((f) => [f, rows.reduce((total, row) => total + row[f], 0)]));

// Ringkasan dari jumlah tiap kolom, mis. hasil SUM() dari database
const rangkumTotal = (jumlah, games) => ({
  games,
  ppg: rataRata(jumlah.poin, games),
  rpg: rataRata(hitungReb(jumlah), games),
  apg: rataRata(jumlah.ast, games),
  spg: rataRata(jumlah.stl, games),
  bpg: rataRata(jumlah.blk, games),
  mpg: rataRata(jumlah.menit, games),
  tpg: rataRata(jumlah.tov, games),
  fg_pct: persen(jumlah.fgm, jumlah.fga),
  tp_pct: persen(jumlah.tpm, jumlah.tpa),
  ft_pct: persen(jumlah.ftm, jumlah.fta),
  // Sama dengan rata-rata EFF tiap pertandingan, karena rumusnya hanya tambah dan kurang
  eff: rataRata(hitungEff(jumlah), games),
  totals: { ...jumlah, reb: hitungReb(jumlah) },
});

const rangkum = (rows) => rangkumTotal(jumlahkan(rows), rows.length);

// `items` harus sudah urut dari nilai terbesar. Nilai sama mendapat rank sama: 1, 2, 2, 4.
const beriRank = (items) => {
  let rank = 0;
  return items.map((item, i) => {
    if (i === 0 || item.nilai !== items[i - 1].nilai) rank = i + 1;
    return { rank, ...item };
  });
};

module.exports = {
  STAT_COLUMNS,
  hitungPoin,
  hitungReb,
  hitungEff,
  rangkum,
  rangkumTotal,
  beriRank,
};
