const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  STAT_COLUMNS,
  hitungPoin,
  hitungEff,
  rangkum,
  rangkumTotal,
  beriRank,
} = require('./statCalc');

const baris = (nilai) => ({
  ...Object.fromEntries(STAT_COLUMNS.map((f) => [f, 0])),
  ...nilai,
  poin: hitungPoin({ fgm: 0, tpm: 0, ftm: 0, ...nilai }),
});

const A = baris({ menit: 30, fgm: 8, fga: 15, tpm: 2, tpa: 5, ftm: 4, fta: 5, oreb: 2, dreb: 5, ast: 4, stl: 2, blk: 1, tov: 3, pf: 2 });
const B = baris({ menit: 25, fgm: 3, fga: 9, tpm: 0, tpa: 1, ftm: 2, fta: 3, oreb: 1, dreb: 2, ast: 1, stl: 0, blk: 0, tov: 4, pf: 5 });

test('poin: 2 angka, 3 angka, dan lemparan bebas', () => {
  assert.equal(hitungPoin({ fgm: 8, tpm: 2, ftm: 4 }), 22);
  assert.equal(hitungPoin({ fgm: 3, tpm: 3, ftm: 0 }), 9);
  assert.equal(hitungPoin({ fgm: 0, tpm: 0, ftm: 0 }), 0);
});

test('eff satu pertandingan, termasuk nilai negatif', () => {
  assert.equal(hitungEff(A), 22 + 7 + 4 + 2 + 1 - 7 - 1 - 3); // 25
  assert.equal(hitungEff(B), 8 + 3 + 1 - 6 - 1 - 4); // 1
  assert.equal(hitungEff(baris({ fga: 4, tov: 2 })), -6);
});

test('rangkum: rata-rata, persentase, total', () => {
  const r = rangkum([A, B]);
  assert.equal(r.games, 2);
  assert.deepEqual(
    [r.ppg, r.rpg, r.apg, r.spg, r.bpg, r.mpg, r.tpg, r.eff],
    [15, 5, 2.5, 1, 0.5, 27.5, 3.5, 13]
  );
  assert.deepEqual([r.fg_pct, r.tp_pct, r.ft_pct], [45.8, 33.3, 75]); // 11/24, 2/6, 6/8
  assert.equal(r.totals.poin, 30);
  assert.equal(r.totals.reb, 10);
  assert.equal(r.totals.pf, 7);
});

test('rata-rata dibulatkan 2 desimal', () => {
  assert.equal(rangkum([baris({ ast: 1 }), baris({ ast: 1 }), baris({})]).apg, 0.67);
  assert.equal(rangkum([baris({ tov: 1 }), baris({}), baris({})]).eff, -0.33);
});

test('persentase null jika tidak ada attempt, 0 jika tidak ada yang masuk', () => {
  const r = rangkum([baris({ fga: 3 })]);
  assert.equal(r.fg_pct, 0);
  assert.equal(r.tp_pct, null);
  assert.equal(r.ft_pct, null);
});

test('tanpa pertandingan', () => {
  const r = rangkum([]);
  assert.equal(r.games, 0);
  assert.equal(r.ppg, 0);
  assert.equal(r.eff, 0);
  assert.equal(r.fg_pct, null);
});

test('rangkumTotal dari jumlah kolom sama dengan rangkum dari baris', () => {
  const jumlah = Object.fromEntries(STAT_COLUMNS.map((f) => [f, A[f] + B[f]]));
  assert.deepEqual(rangkumTotal(jumlah, 2), rangkum([A, B]));
});

test('rank: nilai sama mendapat rank sama', () => {
  const rank = (nilai) => beriRank(nilai.map((n) => ({ nilai: n }))).map((x) => x.rank);
  assert.deepEqual(rank([15, 9, 9, 3]), [1, 2, 2, 4]);
  assert.deepEqual(rank([5, 5, 5]), [1, 1, 1]);
  assert.deepEqual(rank([]), []);
});
