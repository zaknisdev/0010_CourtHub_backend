const { rules } = require('../middlewares/validate');
const { MATCH_JENIS } = require('../constants/enums');
const { isTanggalValid, tambahHari } = require('../utils/tanggal');

const { required, oneOf } = rules;

// Kedua ujung ikut dihitung, jadi satu tahun kabisat penuh masih boleh
const MAKS_HARI = 366;

const tanggal = (value) =>
  isTanggalValid(value) ? null : 'harus tanggal yang valid dengan format YYYY-MM-DD';

// Dilewati jika `dari` sendiri tidak valid; kesalahannya sudah dilaporkan di field itu
const rentangWajar = (sampai, { dari }) => {
  if (!isTanggalValid(dari)) return null;
  if (sampai < dari) return 'tidak boleh sebelum tanggal dari';
  if (sampai > tambahHari(dari, MAKS_HARI - 1)) {
    return `terlalu jauh, rentang maksimal ${MAKS_HARI} hari`;
  }
  return null;
};

const rentang = {
  dari: [required(), tanggal],
  sampai: [required(), tanggal, rentangWajar],
};

module.exports = {
  attendance: rentang,
  fees: rentang,
  stats: { ...rentang, jenis: [oneOf(MATCH_JENIS)] },
};
