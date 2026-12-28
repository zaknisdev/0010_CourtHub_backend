const { rules } = require('../middlewares/validate');
const { NOTIFICATION_TIPE } = require('../constants/enums');
const { MAX_ID } = require('../utils/query');

const { matches, oneOf } = rules;

const tipe = [oneOf(NOTIFICATION_TIPE)];
const angka = matches(/^[1-9]\d{0,5}$/, 'harus angka bulat minimal 1');
// 0 diterima: berarti semua notifikasi dari awal
const idTerakhir = (value) =>
  /^\d+$/.test(value) && Number(value) <= MAX_ID ? null : 'harus angka bulat minimal 0';

module.exports = {
  list: { tipe, belum_dibaca: [oneOf(['true', 'false'])], page: [angka], limit: [angka] },
  since: { after_id: [idTerakhir], limit: [angka] },
  readAll: { tipe },
};
