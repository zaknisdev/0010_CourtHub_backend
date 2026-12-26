const { rules } = require('../middlewares/validate');
const { MATCH_JENIS, MATCH_STATUS, MATCH_HASIL } = require('../constants/enums');
const { KUARTER, MAKS_OT, MAKS_SKOR_BABAK } = require('../constants/match');
const { isTanggalValid } = require('../utils/tanggal');

const { required, notEmpty, string, maxLength, matches, oneOf } = rules;

const tanggal = (value) =>
  isTanggalValid(value) ? null : 'harus tanggal yang valid dengan format YYYY-MM-DD';
const angka = matches(/^[1-9]\d{0,5}$/, 'harus angka bulat minimal 1');

const FORMAT = {
  lawan: [string(), maxLength(100)],
  tanggal: [tanggal],
  jam: [string(), matches(/^([01]\d|2[0-3]):[0-5]\d$/, 'harus format HH:mm')],
  lokasi: [string(), maxLength(100)],
  jenis: [oneOf(MATCH_JENIS)],
};

const withFirstRule = (makeRule) =>
  Object.fromEntries(Object.entries(FORMAT).map(([field, list]) => [field, [makeRule(), ...list]]));

const daftarId = (value) =>
  Array.isArray(value) && value.every((id) => Number.isInteger(id) && id > 0)
    ? null
    : 'harus array berisi id anggota (angka bulat positif)';

const isSkor = (value) => Number.isInteger(value) && value >= 0 && value <= MAKS_SKOR_BABAK;

// Hanya bentuk dan urutan babak. Aturan seri/OT ada di service karena butuh jumlah skor.
const skorKuarter = (value) => {
  if (!Array.isArray(value)) return 'harus array skor per babak';
  if (value.length > KUARTER.length + MAKS_OT) return `maksimal ${MAKS_OT} babak OT`;

  const panjang = Math.max(value.length, KUARTER.length);
  for (let i = 0; i < panjang; i += 1) {
    const babak = KUARTER[i] || `OT${i - KUARTER.length + 1}`;
    const item = value[i];
    if (!item || item.babak !== babak) {
      return `harus berisi Q1-Q4 lalu OT1, OT2, dst. secara berurutan (urutan ke-${i + 1} harus ${babak})`;
    }
    if (!isSkor(item.tim) || !isSkor(item.lawan)) {
      return `${babak}: tim dan lawan harus angka bulat 0-${MAKS_SKOR_BABAK}`;
    }
  }
  return null;
};

module.exports = {
  create: withFirstRule(required),
  // Field boleh tidak dikirim, tapi kalau dikirim tidak boleh kosong
  update: withFirstRule(notEmpty),
  roster: { user_ids: [required(), daftarId] },
  score: { skor_kuarter: [required(), skorKuarter] },
  cancel: { alasan: [string(), maxLength(255)] },
  list: {
    q: [string(), maxLength(100)],
    jenis: [oneOf(MATCH_JENIS)],
    status: [oneOf(MATCH_STATUS)],
    hasil: [oneOf(MATCH_HASIL)],
    dari: [tanggal],
    sampai: [tanggal],
    page: [angka],
    limit: [angka],
  },
};
