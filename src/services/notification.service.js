const { User, Notification } = require('../models');

// Untuk semua fungsi di sini: kirim `transaction` supaya notifikasi ikut batal kalau perubahan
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

module.exports = { kirimKeUser, kirimKeSemuaAnggotaAktif, kirimKePengurusAktif };
