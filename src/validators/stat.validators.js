const { rules } = require('../middlewares/validate');
const AppError = require('../utils/AppError');
const { MATCH_JENIS, POSISI } = require('../constants/enums');
const { MAKS_ROSTER } = require('../constants/match');

const { string, maxLength, matches, oneOf } = rules;

const KATEGORI = ['ppg', 'rpg', 'apg', 'spg', 'bpg', 'fg_pct', 'tp_pct', 'ft_pct', 'eff'];

// Batas atas tiap field input. `poin` sengaja tidak ada: selalu dihitung server.
const BATAS = {
  menit: 60,
  fgm: 200,
  fga: 200,
  tpm: 200,
  tpa: 200,
  ftm: 200,
  fta: 200,
  oreb: 200,
  dreb: 200,
  ast: 200,
  stl: 200,
  blk: 200,
  tov: 200,
  pf: 5,
};
const INPUT_FIELDS = Object.keys(BATAS);

// [field, tidak boleh lebih dari]. Tembakan 3 angka (TPM/TPA) termasuk field goal.
const PASANGAN = [
  ['fgm', 'fga'],
  ['tpm', 'tpa'],
  ['ftm', 'fta'],
  ['tpm', 'fgm'],
  ['tpa', 'fga'],
];

const isAngka = (value, maks) => Number.isInteger(value) && value >= 0 && value <= maks;

// Memeriksa satu baris lengkap. `awalan` mis. "stats[2]." untuk input banyak pemain.
const periksaStat = (item, awalan = '') => {
  const errors = [];
  const salah = new Set();
  const tambah = (field, message) => {
    if (salah.has(field)) return; // cukup error pertama per field
    salah.add(field);
    errors.push({ field: `${awalan}${field}`, message });
  };

  for (const [field, maks] of Object.entries(BATAS)) {
    if (item[field] === undefined || item[field] === null) {
      tambah(field, `${field.toUpperCase()} wajib diisi`);
    } else if (!isAngka(item[field], maks)) {
      tambah(field, `${field.toUpperCase()} harus angka bulat 0-${maks}`);
    }
  }
  for (const [kecil, besar] of PASANGAN) {
    if (!salah.has(kecil) && !salah.has(besar) && item[kecil] > item[besar]) {
      tambah(kecil, `${kecil.toUpperCase()} tidak boleh lebih dari ${besar.toUpperCase()}`);
    }
  }
  // Sisanya tembakan 2 angka. Mis. FGM 5, FGA 5, TPM 0, TPA 5 mustahil: 5 masuk dari 0 percobaan.
  if (
    !['fgm', 'fga', 'tpm', 'tpa'].some((field) => salah.has(field)) &&
    item.fgm - item.tpm > item.fga - item.tpa
  ) {
    tambah(
      'fgm',
      'Tembakan 2 angka yang masuk (FGM - TPM) tidak boleh lebih dari percobaannya (FGA - TPA)'
    );
  }
  return errors;
};

const lemparJikaSalah = (errors) => {
  if (errors.length > 0) throw AppError.badRequest('Validasi gagal', errors);
};

const assertStat = (item) => lemparJikaSalah(periksaStat(item));

// Middleware body { stats: [...] }. Tidak memakai validate() karena errornya per pemain per field.
const validateStats = (req, res, next) => {
  const stats = req.body && req.body.stats;
  if (!Array.isArray(stats) || stats.length === 0 || stats.length > MAKS_ROSTER) {
    lemparJikaSalah([
      { field: 'stats', message: `stats harus array berisi 1-${MAKS_ROSTER} pemain` },
    ]);
  }

  const terpakai = new Set();
  const errors = stats.flatMap((item, i) => {
    const awalan = `stats[${i}]`;
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return [{ field: awalan, message: 'Data pemain harus berupa objek' }];
    }
    const hasil = periksaStat(item, `${awalan}.`);
    if (!Number.isInteger(item.user_id) || item.user_id < 1) {
      hasil.unshift({ field: `${awalan}.user_id`, message: 'user_id harus angka bulat positif' });
    } else if (terpakai.has(item.user_id)) {
      hasil.unshift({ field: `${awalan}.user_id`, message: 'Pemain dikirim lebih dari sekali' });
    }
    terpakai.add(item.user_id);
    return hasil;
  });
  lemparJikaSalah(errors);
  return next();
};

const angka = matches(/^[1-9]\d{0,5}$/, 'harus angka bulat minimal 1');
const teks = [string(), maxLength(100)];
const halaman = { page: [angka], limit: [angka] };

module.exports = {
  KATEGORI,
  INPUT_FIELDS,
  assertStat,
  validateStats,
  players: { q: teks, posisi: [oneOf(POSISI)], ...halaman },
  player: { n: [matches(/^([5-9]|10)$/, 'harus angka bulat 5-10')], lawan: teks },
  leaderboard: {
    kategori: [oneOf(KATEGORI)],
    min_games: [angka],
    limit: [angka],
    jenis: [oneOf(MATCH_JENIS)],
  },
  search: { q: teks, ...halaman },
};
