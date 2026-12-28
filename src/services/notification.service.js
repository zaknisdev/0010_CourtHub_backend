const { Op, fn, col } = require('sequelize');
const { User, Notification } = require('../models');
const { NOTIFICATION_TIPE } = require('../constants/enums');
const { isEmpty, buatHalaman, findByIdOrFail } = require('../utils/query');

const DEFAULT_SINCE = 50;
const MAKS_SINCE = 100;

// ---------- pengiriman (dipakai modul lain) ----------

// Untuk semua fungsi kirim*: kirim `transaction` supaya notifikasi ikut batal kalau perubahan
// datanya gagal disimpan. Mengembalikan jumlah penerima.

const kirimKeUser = async (userIds, judul, isi, tipe, transaction) => {
  if (userIds.length === 0) return 0;
  await Notification.bulkCreate(
    userIds.map((userId) => ({ user_id: userId, judul, isi, tipe })),
    { transaction, validate: true }
  );
  return userIds.length;
};

const kirimKeUserAktif = async (filter, judul, isi, tipe, transaction) => {
  const users = await User.findAll({
    where: { ...filter, status: 'AKTIF' },
    attributes: ['id'],
    transaction,
  });
  return kirimKeUser(users.map((user) => user.id), judul, isi, tipe, transaction);
};

// Semua user berstatus AKTIF (Pengurus maupun Anggota)
const kirimKeSemuaAnggotaAktif = (judul, isi, tipe, transaction) =>
  kirimKeUserAktif({}, judul, isi, tipe, transaction);

const kirimKePengurusAktif = (judul, isi, tipe, transaction) =>
  kirimKeUserAktif({ role: 'PENGURUS' }, judul, isi, tipe, transaction);

// ---------- milik user yang login ----------

const toResponse = ({ id, judul, isi, tipe, dibaca, created_at }) => ({
  id,
  judul,
  isi,
  tipe,
  dibaca,
  created_at,
});

// Milik orang lain dianggap tidak ada (404), supaya keberadaan id-nya tidak terungkap
const findMilik = (userId, id) =>
  findByIdOrFail(Notification.scope({ where: { user_id: userId } }), id, 'Notifikasi tidak ditemukan');

const list = async (userId, query) => {
  const where = { user_id: userId };
  if (!isEmpty(query.tipe)) where.tipe = query.tipe;
  if (!isEmpty(query.belum_dibaca)) where.dibaca = query.belum_dibaca === 'false';

  const { options, pagination } = buatHalaman(query);
  const { rows, count } = await Notification.findAndCountAll({
    where,
    order: [['created_at', 'DESC'], ['id', 'DESC']],
    ...options,
  });
  return { items: rows.map(toResponse), pagination: pagination(count) };
};

const unreadCount = async (userId) => {
  const rows = await Notification.findAll({
    where: { user_id: userId, dibaca: false },
    attributes: ['tipe', [fn('COUNT', col('id')), 'jumlah']],
    group: ['tipe'],
    raw: true,
  });
  const perTipe = Object.fromEntries(NOTIFICATION_TIPE.map((tipe) => [tipe, 0]));
  rows.forEach((row) => {
    perTipe[row.tipe] = Number(row.jumlah);
  });
  return { total: Object.values(perTipe).reduce((a, b) => a + b, 0), per_tipe: perTipe };
};

// Untuk polling. latest_id adalah nilai after_id berikutnya: id terakhir yang ikut terkirim, bukan
// id terbaru di database, supaya tidak ada yang terlewat kalau jumlahnya melebihi limit.
const since = async (userId, query) => {
  if (isEmpty(query.after_id)) {
    return { latest_id: (await Notification.max('id', { where: { user_id: userId } })) || 0 };
  }

  const afterId = Number(query.after_id);
  const rows = await Notification.findAll({
    where: { user_id: userId, id: { [Op.gt]: afterId } },
    order: [['id', 'ASC']],
    limit: Math.min(Number(query.limit) || DEFAULT_SINCE, MAKS_SINCE),
  });
  return {
    items: rows.map(toResponse),
    latest_id: rows.length > 0 ? rows[rows.length - 1].id : afterId,
  };
};

const markRead = async (userId, id) => {
  const row = await findMilik(userId, id);
  await row.update({ dibaca: true });
  return toResponse(row);
};

const markAllRead = async (userId, query) => {
  const where = { user_id: userId, dibaca: false };
  if (!isEmpty(query.tipe)) where.tipe = query.tipe;
  const [diperbarui] = await Notification.update({ dibaca: true }, { where });
  return { diperbarui };
};

const remove = async (userId, id) => {
  await (await findMilik(userId, id)).destroy();
};

module.exports = {
  kirimKeUser,
  kirimKeSemuaAnggotaAktif,
  kirimKePengurusAktif,
  list,
  unreadCount,
  since,
  markRead,
  markAllRead,
  remove,
};
