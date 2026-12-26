const { rules } = require('../middlewares/validate');
const { ROLE, USER_STATUS, POSISI } = require('../constants/enums');

const { required, notEmpty, string, email, maxLength, matches, oneOf } = rules;

const FORMAT = {
  nama: [string(), maxLength(100)],
  nim: [matches(/^\d{11}$/, 'harus 11 digit angka')],
  email: [string(), email(), maxLength(100)],
  no_hp: [matches(/^\d{10,15}$/, 'hanya boleh angka, 10-15 digit')],
  angkatan: [matches(/^\d{4}$/, 'harus angka 4 digit')],
};

// Boleh kosong/null (pada update: mengosongkan nilainya)
const OPSIONAL = {
  posisi: [oneOf(POSISI)],
  nomor_punggung: [matches(/^\d{1,2}$/, 'harus angka 0-99')],
  tinggi_cm: [matches(/^[1-9]\d{0,2}$/, 'harus angka bulat 1-999')],
};

const withFirstRule = (makeRule) =>
  Object.fromEntries(Object.entries(FORMAT).map(([field, list]) => [field, [makeRule(), ...list]]));

const create = { ...withFirstRule(required), ...OPSIONAL };

// Field boleh tidak dikirim, tapi kalau dikirim tidak boleh kosong
const update = { ...withFirstRule(notEmpty), ...OPSIONAL };

const list = {
  q: [string(), maxLength(100)],
  posisi: [oneOf(POSISI)],
  angkatan: FORMAT.angkatan,
  status: [oneOf(USER_STATUS)],
  role: [oneOf(ROLE)],
  page: [matches(/^[1-9]\d{0,5}$/, 'harus angka bulat minimal 1')],
  limit: [matches(/^[1-9]\d{0,5}$/, 'harus angka bulat minimal 1')],
};

const reject = {
  alasan: [string(), maxLength(255)],
};

const changeRole = {
  role: [required(), oneOf(ROLE)],
};

module.exports = { create, update, list, reject, changeRole };
