const { sequelize } = require('../models');
const { findMember, lockMember } = require('./member.service');
const { toFotoPath, hapusFileLama } = require('../utils/fileStorage');
const { toSafeUser, toFotoUrl } = require('../utils/user');

const toFoto = (fotoPath) => ({ foto_path: fotoPath, foto_url: toFotoUrl(fotoPath) });

const getProfile = async (userId) => toSafeUser(await findMember(userId));

const updateProfile = async (userId, { no_hp, tinggi_cm }) => {
  const user = await findMember(userId);

  const data = {};
  if (no_hp !== undefined) data.no_hp = String(no_hp).trim();
  if (tinggi_cm !== undefined) data.tinggi_cm = Number(tinggi_cm);

  await user.update(data);
  return toSafeUser(user);
};

// Ganti foto_path dan kembalikan nilai lamanya. Baris user dikunci supaya dua upload
// bersamaan tidak membaca foto lama yang sama (salah satu file akan jadi yatim).
const gantiFotoPath = (userId, fotoPath) =>
  sequelize.transaction(async (transaction) => {
    const user = await lockMember(userId, transaction);
    const lama = user.foto_path;
    await user.update({ foto_path: fotoPath }, { transaction });
    return lama;
  });

// Dipakai untuk foto sendiri maupun foto anggota lain (oleh Pengurus)
const simpanFoto = async (userId, file) => {
  const fotoPath = toFotoPath(file.filename);

  let lama;
  try {
    lama = await gantiFotoPath(userId, fotoPath);
  } catch (err) {
    await hapusFileLama(fotoPath); // DB gagal: file yang baru tersimpan jangan jadi yatim
    throw err;
  }

  // File lama baru dihapus setelah transaksi berhasil
  await hapusFileLama(lama);
  return toFoto(fotoPath);
};

const hapusFoto = async (userId) => {
  await hapusFileLama(await gantiFotoPath(userId, null));
  return toFoto(null);
};

module.exports = { getProfile, updateProfile, simpanFoto, hapusFoto };
