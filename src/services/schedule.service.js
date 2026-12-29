const { Op } = require('sequelize');
const { sequelize, Schedule, AttendanceSession } = require('../models');
const AppError = require('../utils/AppError');
const { kirimKeSemuaAnggotaAktif } = require('./notification.service');
const { mulaiSekarang } = require('../utils/query');
const {
  sekarangWib,
  tambahHari,
  rentangBulan,
  namaHari,
  formatTanggal,
  formatJam,
} = require('../utils/tanggal');

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_ID = 2147483647; // batas INTEGER PostgreSQL
const TIPE_NOTIFIKASI = 'JADWAL';

const isEmpty = (value) =>
  value === undefined || value === null || (typeof value === 'string' && value.trim() === '');

const toText = (value) => String(value).trim();
const toNullableText = (value) => (isEmpty(value) ? null : toText(value));

// Field yang boleh diisi lewat create/update. Field lain di body (status, berulang, ...) diabaikan.
const EDITABLE_FIELDS = {
  tanggal: toText,
  jam_mulai: toText,
  jam_selesai: toText,
  lokasi: toText,
  materi: toNullableText,
  catatan: toNullableText,
};

const pickEditable = (input) =>
  Object.fromEntries(
    Object.entries(EDITABLE_FIELDS)
      .filter(([field]) => input[field] !== undefined)
      .map(([field, convert]) => [field, convert(input[field])])
  );

const escapeLike = (text) => text.replace(/[\\%_]/g, '\\$&');

const toResponse = (schedule, punyaSesiPresensi) => ({
  ...schedule.get({ plain: true }),
  jam_mulai: formatJam(schedule.jam_mulai),
  jam_selesai: formatJam(schedule.jam_selesai),
  punyaSesiPresensi,
});

const punyaSesi = async (scheduleId, transaction) =>
  (await AttendanceSession.count({ where: { schedule_id: scheduleId }, transaction })) > 0;

const findSchedule = async (id, options = {}) => {
  const valid = /^\d+$/.test(String(id)) && Number(id) <= MAX_ID;
  const schedule = valid ? await Schedule.findByPk(Number(id), options) : null;
  if (!schedule) throw AppError.notFound('Jadwal tidak ditemukan');
  return schedule;
};

// Kunci baris jadwal. Membuka sesi presensi (insert dengan FK ke baris ini) ikut menunggu,
// jadi hasil punyaSesi() tetap benar sampai transaksi selesai.
const lockSchedule = (id, transaction) =>
  findSchedule(id, { transaction, lock: transaction.LOCK.UPDATE });

const assertJamUrut = (mulai, selesai) => {
  if (formatJam(selesai) <= formatJam(mulai)) {
    throw AppError.badRequest('Jam selesai harus setelah jam mulai');
  }
};

const assertBelumLewat = (tanggal) => {
  if (tanggal < sekarangWib().tanggal) {
    throw AppError.badRequest('Tanggal tidak boleh sebelum hari ini');
  }
};

// Lewat = jam selesainya sudah tercapai (WIB)
const sudahLewat = (schedule) => {
  const now = sekarangWib();
  if (schedule.tanggal !== now.tanggal) return schedule.tanggal < now.tanggal;
  return formatJam(schedule.jam_selesai) <= now.jam;
};

const teksJam = (s) => `pukul ${formatJam(s.jam_mulai)}-${formatJam(s.jam_selesai)}`;
const teksJadwal = (s) => `${formatTanggal(s.tanggal)}, ${teksJam(s)} di ${s.lokasi}`;

const kirimNotifikasi = (judul, isi, transaction) =>
  kirimKeSemuaAnggotaAktif(judul, isi, TIPE_NOTIFIKASI, transaction);

const buatFilterTanggal = ({ dari, sampai, bulan }) => {
  if (!isEmpty(bulan)) {
    if (!isEmpty(dari) || !isEmpty(sampai)) {
      throw AppError.badRequest('Filter bulan tidak bisa digabung dengan dari/sampai');
    }
    return { [Op.between]: rentangBulan(bulan) };
  }
  if (isEmpty(dari) && isEmpty(sampai)) return { [Op.gte]: sekarangWib().tanggal };
  if (!isEmpty(dari) && !isEmpty(sampai) && dari > sampai) {
    throw AppError.badRequest('Tanggal dari tidak boleh setelah tanggal sampai');
  }
  return {
    ...(isEmpty(dari) ? {} : { [Op.gte]: dari }),
    ...(isEmpty(sampai) ? {} : { [Op.lte]: sampai }),
  };
};

const list = async (query) => {
  const where = { tanggal: buatFilterTanggal(query) };
  if (!isEmpty(query.q)) {
    const pattern = `%${escapeLike(query.q.trim())}%`;
    where[Op.or] = [{ lokasi: { [Op.iLike]: pattern } }, { materi: { [Op.iLike]: pattern } }];
  }
  if (!isEmpty(query.status)) where.status = query.status;

  // id sebagai penentu terakhir supaya urutan stabil antar halaman
  const order = [['tanggal', 'ASC'], ['jam_mulai', 'ASC'], ['id', 'ASC']];

  let rows;
  let pagination = null;
  if (!isEmpty(query.bulan)) {
    rows = await Schedule.findAll({ where, order });
  } else {
    const page = Number(query.page) || 1;
    const limit = Math.min(Number(query.limit) || DEFAULT_LIMIT, MAX_LIMIT);
    const result = await Schedule.findAndCountAll({
      where,
      order,
      limit,
      offset: (page - 1) * limit,
    });
    rows = result.rows;
    pagination = {
      page,
      limit,
      total: result.count,
      totalPages: Math.ceil(result.count / limit),
    };
  }

  const sesi =
    rows.length === 0
      ? []
      : await AttendanceSession.findAll({
          where: { schedule_id: rows.map((row) => row.id) },
          attributes: ['schedule_id'],
        });
  const idBersesi = new Set(sesi.map((s) => s.schedule_id));

  return { items: rows.map((row) => toResponse(row, idBersesi.has(row.id))), pagination };
};

// Latihan AKTIF terdekat yang belum mulai, atau null
const berikutnya = async () => {
  const schedule = await Schedule.findOne({
    where: { status: 'AKTIF', ...mulaiSekarang('jam_mulai') },
    order: [['tanggal', 'ASC'], ['jam_mulai', 'ASC'], ['id', 'ASC']],
  });
  if (!schedule) return null;
  const { id, tanggal, jam_mulai, jam_selesai, lokasi, materi } = toResponse(schedule);
  return { id, tanggal, jam_mulai, jam_selesai, lokasi, materi };
};

const getById = async (id) => {
  const schedule = await findSchedule(id);
  return toResponse(schedule, await punyaSesi(schedule.id));
};

const create = async (input) => {
  const data = pickEditable(input);
  const jumlah = Number(input.ulang_mingguan) || 1;
  assertBelumLewat(data.tanggal);
  assertJamUrut(data.jam_mulai, data.jam_selesai);

  const items = await sequelize.transaction(async (transaction) => {
    const created = await Schedule.bulkCreate(
      Array.from({ length: jumlah }, (_, minggu) => ({
        ...data,
        tanggal: tambahHari(data.tanggal, minggu * 7),
        berulang: jumlah > 1,
      })),
      { transaction, validate: true }
    );

    const isi =
      jumlah > 1
        ? `Latihan setiap ${namaHari(data.tanggal)} selama ${jumlah} minggu mulai ` +
          `${formatTanggal(data.tanggal)}, ${teksJam(data)} di ${data.lokasi}.`
        : `Latihan ${teksJadwal(data)}.`;
    await kirimNotifikasi('Jadwal latihan baru', isi, transaction);
    return created;
  });

  return { items: items.map((item) => toResponse(item, false)) };
};

// Hanya baris ini yang berubah, bukan seluruh seri jadwal berulang
const update = (id, input) =>
  sequelize.transaction(async (transaction) => {
    const schedule = await lockSchedule(id, transaction);
    if (schedule.status === 'DIBATALKAN') throw AppError.conflict('Jadwal sudah dibatalkan');

    const lama = toResponse(schedule);
    const data = pickEditable(input);
    // Field yang nilainya sama tidak dianggap perubahan, jadi client boleh mengirim form lengkap
    const berubah = Object.keys(data).filter((field) => data[field] !== lama[field]);

    const adaSesi = await punyaSesi(schedule.id, transaction);
    const waktuBerubah = berubah.some((f) => ['tanggal', 'jam_mulai', 'jam_selesai'].includes(f));
    if (adaSesi && waktuBerubah) throw AppError.conflict('Jadwal sudah memiliki sesi presensi');
    if (berubah.length === 0) return toResponse(schedule, adaSesi);

    if (berubah.includes('tanggal')) assertBelumLewat(data.tanggal);
    if (waktuBerubah) {
      assertJamUrut(data.jam_mulai ?? lama.jam_mulai, data.jam_selesai ?? lama.jam_selesai);
    }

    await schedule.update(data, { transaction });

    const sebelum = teksJadwal(lama);
    const sesudah = teksJadwal(schedule);
    await kirimNotifikasi(
      'Jadwal latihan diubah',
      sebelum === sesudah
        ? `Materi atau catatan latihan ${sesudah} diperbarui.`
        : `Latihan ${sebelum} diubah menjadi ${sesudah}.`,
      transaction
    );
    return toResponse(schedule, adaSesi);
  });

const cancel = (id, { alasan }) =>
  sequelize.transaction(async (transaction) => {
    const schedule = await lockSchedule(id, transaction);
    if (schedule.status === 'DIBATALKAN') throw AppError.conflict('Jadwal sudah dibatalkan');

    const teksAlasan = toNullableText(alasan);
    const catatan = teksAlasan
      ? [schedule.catatan, `Alasan dibatalkan: ${teksAlasan}`].filter(Boolean).join('\n')
      : schedule.catatan;
    await schedule.update({ status: 'DIBATALKAN', catatan }, { transaction });

    const isi = `Latihan ${teksJadwal(schedule)} dibatalkan.`;
    await kirimNotifikasi(
      'Jadwal latihan dibatalkan',
      teksAlasan ? `${isi} Alasan: ${teksAlasan}` : isi,
      transaction
    );
    return toResponse(schedule, await punyaSesi(schedule.id, transaction));
  });

const remove = (id) =>
  sequelize.transaction(async (transaction) => {
    const schedule = await lockSchedule(id, transaction);
    if (await punyaSesi(schedule.id, transaction)) {
      throw AppError.conflict(
        'Jadwal yang sudah memiliki sesi presensi hanya dapat dibatalkan'
      );
    }

    await schedule.destroy({ transaction });
    if (schedule.status === 'AKTIF' && !sudahLewat(schedule)) {
      await kirimNotifikasi(
        'Jadwal latihan dihapus',
        `Latihan ${teksJadwal(schedule)} dihapus dari jadwal.`,
        transaction
      );
    }
  });

module.exports = {
  list,
  berikutnya,
  getById,
  create,
  update,
  cancel,
  remove,
  // dipakai modul presensi
  lockSchedule,
  punyaSesi,
  teksJadwal,
};
