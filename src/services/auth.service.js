const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const { sequelize, User, Notification } = require('../models');
const AppError = require('../utils/AppError');
const {
  generateTokenPair,
  verifyRefreshToken,
  hashToken,
  isSameHash,
} = require('../utils/token');

const BCRYPT_COST = 10;
const SECRET_FIELDS = ['password_hash', 'refresh_token_hash'];

const MSG_LOGIN_GAGAL = 'Email atau password salah';
const MSG_SESI_BERAKHIR = 'Sesi berakhir, silakan login ulang';

// Hash palsu untuk menyamakan waktu respons saat email tidak ditemukan,
// supaya penyerang tidak bisa menebak email terdaftar dari lama respons.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-courthub', BCRYPT_COST);

const normalizeEmail = (email) => String(email).trim().toLowerCase();

const toSafeUser = (user) => {
  const plain = user.get({ plain: true });
  SECRET_FIELDS.forEach((f) => delete plain[f]);
  return plain;
};

const toLoginUser = (user) => ({
  id: user.id,
  nama: user.nama,
  email: user.email,
  role: user.role,
  status: user.status,
  harus_ganti_password: user.harus_ganti_password,
  foto_path: user.foto_path,
});

const register = async (input) => {
  const nama = input.nama.trim();
  const nim = String(input.nim).trim();
  const email = normalizeEmail(input.email);

  const existing = await User.findAll({
    where: { [Op.or]: [{ nim }, { email }] },
    attributes: ['nim', 'email'],
  });
  if (existing.some((u) => u.nim === nim)) throw AppError.conflict('NIM sudah terdaftar');
  if (existing.some((u) => u.email === email)) throw AppError.conflict('Email sudah terdaftar');

  const password_hash = await bcrypt.hash(input.password, BCRYPT_COST);

  const user = await sequelize.transaction(async (transaction) => {
    const created = await User.create(
      {
        nama,
        nim,
        email,
        password_hash,
        no_hp: String(input.no_hp).trim(),
        angkatan: Number(input.angkatan),
        // dipaksa, role/status dari body diabaikan
        role: 'ANGGOTA',
        status: 'MENUNGGU',
      },
      { transaction }
    );

    const pengurus = await User.findAll({
      where: { role: 'PENGURUS', status: 'AKTIF' },
      attributes: ['id'],
      transaction,
    });

    if (pengurus.length > 0) {
      await Notification.bulkCreate(
        pengurus.map((p) => ({
          user_id: p.id,
          tipe: 'PENGINGAT',
          judul: 'Pendaftar baru',
          isi: `${nama} (${nim}) menunggu persetujuan`,
        })),
        { transaction }
      );
    }

    return created;
  });

  return toSafeUser(user);
};

const login = async ({ email, password }) => {
  const user = await User.scope('withSecret').findOne({
    where: { email: normalizeEmail(email) },
  });

  const passwordOk = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !passwordOk) {
    throw AppError.unauthorized(MSG_LOGIN_GAGAL);
  }

  // Status dicek SETELAH password benar, supaya status akun tidak bocor ke orang lain
  if (user.status === 'MENUNGGU') {
    throw AppError.forbidden('Akun masih menunggu persetujuan Pengurus');
  }
  if (user.status !== 'AKTIF') {
    throw AppError.forbidden('Akun tidak aktif');
  }

  const { accessToken, refreshToken, refreshTokenHash } = generateTokenPair(user);
  await user.update({ refresh_token_hash: refreshTokenHash });

  return { accessToken, refreshToken, user: toLoginUser(user) };
};

const refresh = async ({ refreshToken }) => {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw AppError.unauthorized(MSG_SESI_BERAKHIR);
  }

  const user = await User.scope('withSecret').findByPk(payload.id);
  const oldHash = hashToken(refreshToken);

  if (!user || user.status !== 'AKTIF' || !isSameHash(oldHash, user.refresh_token_hash)) {
    throw AppError.unauthorized(MSG_SESI_BERAKHIR);
  }

  // Rotasi: hash baru menimpa hash lama. Kondisi WHERE pada hash lama membuat
  // rotasi atomik: jika dua request refresh datang bersamaan dengan token yang sama,
  // hanya satu yang berhasil.
  const tokens = generateTokenPair(user);
  const [affected] = await User.update(
    { refresh_token_hash: tokens.refreshTokenHash },
    { where: { id: user.id, refresh_token_hash: oldHash } }
  );
  if (affected === 0) {
    throw AppError.unauthorized(MSG_SESI_BERAKHIR);
  }

  return { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
};

const logout = async (userId) => {
  await User.update({ refresh_token_hash: null }, { where: { id: userId } });
};

const getMe = async (userId) => {
  const user = await User.findByPk(userId);
  if (!user) throw AppError.notFound('User tidak ditemukan');
  return toSafeUser(user);
};

const changePassword = async (userId, { password_lama, password_baru }) => {
  const user = await User.scope('withSecret').findByPk(userId);
  if (!user) throw AppError.notFound('User tidak ditemukan');

  const ok = await bcrypt.compare(password_lama, user.password_hash);
  if (!ok) throw AppError.badRequest('Password lama salah');

  await user.update({
    password_hash: await bcrypt.hash(password_baru, BCRYPT_COST),
    harus_ganti_password: false,
    // cabut refresh token: perangkat lain harus login ulang
    refresh_token_hash: null,
  });
};

module.exports = { register, login, refresh, logout, getMe, changePassword };
