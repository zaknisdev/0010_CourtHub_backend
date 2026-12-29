const { Op } = require('sequelize');
const AppError = require('./AppError');
const { sekarangWib } = require('./tanggal');

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_ID = 2147483647; // batas INTEGER PostgreSQL

const isEmpty = (value) =>
  value === undefined || value === null || (typeof value === 'string' && value.trim() === '');

// "%", "_", dan "\" dari user dicari sebagai teks biasa
const mengandung = (teks) => ({ [Op.iLike]: `%${teks.trim().replace(/[\\%_]/g, '\\$&')}%` });

// null jika kedua ujung kosong
const filterTanggal = ({ dari, sampai }) => {
  if (isEmpty(dari) && isEmpty(sampai)) return null;
  if (!isEmpty(dari) && !isEmpty(sampai) && dari > sampai) {
    throw AppError.badRequest('Tanggal dari tidak boleh setelah tanggal sampai');
  }
  return {
    ...(isEmpty(dari) ? {} : { [Op.gte]: dari }),
    ...(isEmpty(sampai) ? {} : { [Op.lte]: sampai }),
  };
};

// Jadwal atau pertandingan yang mulainya sekarang atau nanti (WIB). `kolomJam` = kolom jam mulai.
const mulaiSekarang = (kolomJam) => {
  const { tanggal, jam } = sekarangWib();
  return {
    [Op.or]: [{ tanggal: { [Op.gt]: tanggal } }, { tanggal, [kolomJam]: { [Op.gte]: jam } }],
  };
};

const buatHalaman = (query) => {
  const page = Number(query.page) || 1;
  const limit = Math.min(Number(query.limit) || DEFAULT_LIMIT, MAX_LIMIT);
  return {
    options: { limit, offset: (page - 1) * limit },
    pagination: (total) => ({ page, limit, total, totalPages: Math.ceil(total / limit) }),
  };
};

// Id dari URL; yang bukan angka atau di luar jangkauan dianggap tidak ditemukan
const findByIdOrFail = async (model, id, pesan, options = {}) => {
  const valid = /^\d+$/.test(String(id)) && Number(id) <= MAX_ID;
  const row = valid ? await model.findByPk(Number(id), options) : null;
  if (!row) throw AppError.notFound(pesan);
  return row;
};

module.exports = {
  MAX_ID,
  isEmpty,
  mengandung,
  filterTanggal,
  mulaiSekarang,
  buatHalaman,
  findByIdOrFail,
};
