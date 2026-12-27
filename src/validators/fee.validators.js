const { rules } = require('../middlewares/validate');
const { FEE_PAYMENT_STATUS } = require('../constants/enums');
const { isTanggalValid } = require('../utils/tanggal');

const { required, notEmpty, string, minLength, maxLength, matches, oneOf } = rules;

const MAKS_NOMINAL = 10000000;

const tanggal = (value) =>
  isTanggalValid(value) ? null : 'harus tanggal yang valid dengan format YYYY-MM-DD';
const angka = matches(/^[1-9]\d{0,5}$/, 'harus angka bulat minimal 1');
const nominal = (value) =>
  Number.isInteger(value) && value > 0 && value <= MAKS_NOMINAL
    ? null
    : 'harus angka bulat 1 sampai 10.000.000';

const FORMAT = {
  periode: [string(), maxLength(20)],
  nominal: [nominal],
  jatuh_tempo: [tanggal],
};

const withFirstRule = (makeRule) =>
  Object.fromEntries(Object.entries(FORMAT).map(([field, list]) => [field, [makeRule(), ...list]]));

const q = [string(), maxLength(100)];
const status = [oneOf(FEE_PAYMENT_STATUS)];

module.exports = {
  create: withFirstRule(required),
  // Field boleh tidak dikirim, tapi kalau dikirim tidak boleh kosong
  update: withFirstRule(notEmpty),
  reject: {
    alasan: [required(), string(), (value) => minLength(5)(value.trim()), maxLength(500)],
  },
  revert: { alasan: [required(), string(), maxLength(500)] },
  list: { q, page: [angka], limit: [angka] },
  detail: { q, status },
  me: { q, status },
  recap: { dari: [tanggal], sampai: [tanggal] },
};
