const { rules } = require('../middlewares/validate');
const { ATTENDANCE_STATUS } = require('../constants/enums');
const { isTanggalValid } = require('../utils/tanggal');

const { required, string, minLength, maxLength, matches, oneOf } = rules;

const PERLU_ALASAN = ['IZIN', 'SAKIT'];

const tanggal = (value) =>
  isTanggalValid(value) ? null : 'harus tanggal yang valid dengan format YYYY-MM-DD';
const id = matches(/^[1-9]\d{0,9}$/, 'harus angka bulat positif');
const angka = matches(/^[1-9]\d{0,5}$/, 'harus angka bulat minimal 1');

// Wajib diisi hanya untuk IZIN dan SAKIT
const alasanSesuaiStatus = (value, body) =>
  PERLU_ALASAN.includes(body.status) ? required('wajib diisi untuk IZIN dan SAKIT')(value) : null;
alasanSesuaiStatus.isRequired = true;

const rentang = { dari: [tanggal], sampai: [tanggal] };
const halaman = { page: [angka], limit: [angka] };

const statusDanAlasan = {
  status: [required(), oneOf(ATTENDANCE_STATUS)],
  alasan: [alasanSesuaiStatus, string(), maxLength(500)],
};

module.exports = {
  openSession: { schedule_id: [required(), id] },
  listSessions: {
    status: [oneOf(['terbuka', 'ditutup'])],
    ...rentang,
    ...halaman,
  },
  updateRecord: statusDanAlasan,
  createRecord: { user_id: [required(), id], ...statusDanAlasan },
  recap: { ...rentang, q: [string(), maxLength(100)] },
  scan: { kode: [required(), string()] },
  permission: {
    session_id: [required(), id],
    status: [required(), oneOf(PERLU_ALASAN)],
    // Panjang dihitung setelah spasi di awal/akhir dibuang
    alasan: [
      required(),
      string(),
      (value) => minLength(5)(value.trim()),
      maxLength(500),
    ],
  },
  history: { ...rentang, ...halaman },
};
