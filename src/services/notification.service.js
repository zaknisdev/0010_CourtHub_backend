const { User, Notification } = require('../models');

// Satu notifikasi untuk setiap user berstatus AKTIF (Pengurus maupun Anggota).
// Kirim `transaction` supaya notifikasi ikut batal kalau perubahan datanya gagal disimpan.
// Mengembalikan jumlah penerima.
const kirimKeSemuaAnggotaAktif = async (judul, isi, tipe, transaction) => {
  const users = await User.findAll({
    where: { status: 'AKTIF' },
    attributes: ['id'],
    transaction,
  });
  if (users.length === 0) return 0;

  await Notification.bulkCreate(
    users.map((user) => ({ user_id: user.id, judul, isi, tipe })),
    { transaction, validate: true }
  );
  return users.length;
};

module.exports = { kirimKeSemuaAnggotaAktif };
