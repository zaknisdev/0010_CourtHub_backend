const { rules } = require('../middlewares/validate');
const { SCHEDULE_STATUS } = require('../constants/enums');
const { isTanggalValid } = require('../utils/tanggal');

const { required, notEmpty, string, maxLength, matches, oneOf } = rules;

const tanggal = (value) =>
  isTanggalValid(value) ? null : 'harus tanggal yang valid dengan format YYYY-MM-DD';
const jam = [string(), matches(/^([01]\d|2[0-3]):[0-5]\d$/, 'harus format HH:mm')];

const FORMAT = {
  tanggal: [tanggal],
  jam_mulai: jam,
  jam_selesai: jam,
  lokasi: [string(), maxLength(100)],
};

// Boleh kosong/null (pada update: mengosongkan nilainya)
const OPSIONAL = {
  materi: [string(), maxLength(255)],
  catatan: [string(), maxLength(1000)],
};

const withFirstRule = (makeRule) =>
  Object.fromEntries(Object.entries(FORMAT).map(([field, list]) => [field, [makeRule(), ...list]]));

const create = {
  ...withFirstRule(required),
  ...OPSIONAL,
  ulang_mingguan: [matches(/^([1-9]|1[0-2])$/, 'harus angka bulat 1-12')],
};

// Field boleh tidak dikirim, tapi kalau dikirim tidak boleh kosong
const update = { ...withFirstRule(notEmpty), ...OPSIONAL };

const cancel = {
  alasan: [string(), maxLength(255)],
};

const list = {
  q: [string(), maxLength(100)],
  dari: [tanggal],
  sampai: [tanggal],
  bulan: [string(), matches(/^\d{4}-(0[1-9]|1[0-2])$/, 'harus format YYYY-MM')],
  status: [oneOf(SCHEDULE_STATUS)],
  page: [matches(/^[1-9]\d{0,5}$/, 'harus angka bulat minimal 1')],
  limit: [matches(/^[1-9]\d{0,5}$/, 'harus angka bulat minimal 1')],
};

module.exports = { create, update, cancel, list };
