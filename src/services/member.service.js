const bcrypt = require('bcryptjs');
const { Op, fn, col } = require('sequelize');
const { sequelize, User, Notification } = require('../models');
const AppError = require('../utils/AppError');
const { USER_STATUS } = require('../constants/enums');
const {
  BCRYPT_COST,
  normalizeEmail,
  toSafeUser,
  generateTempPassword,
} = require('../utils/user');

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_ID = 2147483647; // batas INTEGER PostgreSQL

const MSG_TIDAK_DITEMUKAN = 'Anggota tidak ditemukan';
const MSG_NIM = 'NIM sudah terdaftar';
const MSG_EMAIL = 'Email sudah terdaftar';
const MSG_NOMOR = 'Nomor punggung sudah dipakai anggota aktif';

const isEmpty = (value) =>
  value === undefined || value === null || (typeof value === 'string' && value.trim() === '');

const toText = (value) => String(value).trim();
const toNullable = (convert) => (value) => (isEmpty(value) ? null : convert(value));

// Field yang boleh diisi lewat create/update beserta konversinya.
// Field lain di body (role, status, password, ...) otomatis diabaikan.
const EDITABLE_FIELDS = {
  nama: toText,
  nim: toText,
  email: normalizeEmail,
  no_hp: toText,
  angkatan: Number,
  posisi: toNullable(toText),
  nomor_punggung: toNullable(Number),
  tinggi_cm: toNullable(Number),
};

const pickEditable = (input) =>
  Object.fromEntries(
    Object.entries(EDITABLE_FIELDS)
      .filter(([field]) => input[field] !== undefined)
      .map(([field, convert]) => [field, convert(input[field])])
  );

const escapeLike = (text) => text.replace(/[\\%_]/g, '\\$&');

const findMember = async (id, options = {}) => {
  const valid = /^\d+$/.test(String(id)) && Number(id) <= MAX_ID;
  const user = valid ? await User.findByPk(Number(id), options) : null;
  if (!user) throw AppError.notFound(MSG_TIDAK_DITEMUKAN);
  return user;
};

// Baca + kunci baris user, supaya dua request bersamaan tidak memproses status yang sama
const lockMember = (id, transaction) =>
  findMember(id, { transaction, lock: transaction.LOCK.UPDATE });

const excludeId = (id) => (id ? { id: { [Op.ne]: id } } : {});

const assertNimEmailUnik = async ({ nim, email }, exceptId) => {
  const or = [];
  if (nim !== undefined) or.push({ nim });
  if (email !== undefined) or.push({ email });
  if (or.length === 0) return;

  const existing = await User.findAll({
    where: { [Op.or]: or, ...excludeId(exceptId) },
    attributes: ['nim', 'email'],
  });
  if (existing.some((u) => u.nim === nim)) throw AppError.conflict(MSG_NIM);
  if (existing.some((u) => u.email === email)) throw AppError.conflict(MSG_EMAIL);
};

const assertNomorTersedia = async (nomor, { exceptId, transaction } = {}) => {
  if (nomor === null || nomor === undefined) return;
  const count = await User.count({
    where: { nomor_punggung: nomor, status: 'AKTIF', ...excludeId(exceptId) },
    transaction,
  });
  if (count > 0) throw AppError.conflict(MSG_NOMOR);
};

// Fallback kalau ada request lain yang menyimpan di antara pengecekan dan penyimpanan
const withUniqueFallback = async (work) => {
  try {
    return await work();
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      const constraint = (err.parent && err.parent.constraint) || '';
      if (constraint.includes('nomor_punggung')) throw AppError.conflict(MSG_NOMOR);
      if (constraint.includes('nim')) throw AppError.conflict(MSG_NIM);
      if (constraint.includes('email')) throw AppError.conflict(MSG_EMAIL);
    }
    throw err;
  }
};

// Mengunci semua baris Pengurus AKTIF (urut id), jadi dua Pengurus yang saling
// menonaktifkan/menurunkan pada saat bersamaan tidak bisa menghabiskan Pengurus.
const lockPengurusAktif = (transaction) =>
  User.findAll({
    where: { role: 'PENGURUS', status: 'AKTIF' },
    attributes: ['id'],
    order: [['id', 'ASC']],
    transaction,
    lock: transaction.LOCK.UPDATE,
  });

const assertBukanPengurusTerakhir = (user, pengurusAktif, message) => {
  const isPengurusAktif = pengurusAktif.some((p) => p.id === user.id);
  if (isPengurusAktif && pengurusAktif.length === 1) throw AppError.conflict(message);
};

const list = async (query) => {
  const page = Number(query.page) || 1;
  const limit = Math.min(Number(query.limit) || DEFAULT_LIMIT, MAX_LIMIT);

  const where = {};
  if (!isEmpty(query.q)) {
    const pattern = `%${escapeLike(query.q.trim())}%`;
    where[Op.or] = [{ nama: { [Op.iLike]: pattern } }, { nim: { [Op.iLike]: pattern } }];
  }
  ['posisi', 'status', 'role'].forEach((field) => {
    if (!isEmpty(query[field])) where[field] = query[field];
  });
  if (!isEmpty(query.angkatan)) where.angkatan = Number(query.angkatan);

  const { rows, count } = await User.findAndCountAll({
    where,
    // id sebagai penentu kedua supaya urutan nama kembar stabil antar halaman
    order: [['nama', 'ASC'], ['id', 'ASC']],
    limit,
    offset: (page - 1) * limit,
  });

  return {
    items: rows.map(toSafeUser),
    pagination: { page, limit, total: count, totalPages: Math.ceil(count / limit) },
  };
};

const getById = async (id, actor) => {
  if (actor.role !== 'PENGURUS' && String(id) !== String(actor.id)) {
    throw AppError.forbidden('Akses ditolak');
  }
  return toSafeUser(await findMember(id));
};

const create = async (input) => {
  const data = pickEditable(input);
  await assertNimEmailUnik(data);
  await assertNomorTersedia(data.nomor_punggung);

  const passwordSementara = generateTempPassword();
  const password_hash = await bcrypt.hash(passwordSementara, BCRYPT_COST);

  const user = await withUniqueFallback(() =>
    User.create({
      ...data,
      password_hash,
      role: 'ANGGOTA',
      status: 'AKTIF',
      harus_ganti_password: true,
    })
  );

  return { member: toSafeUser(user), passwordSementara };
};

const update = async (id, input) => {
  const user = await findMember(id);
  const data = pickEditable(input);

  await assertNimEmailUnik(data, user.id);
  if (user.status === 'AKTIF') {
    await assertNomorTersedia(data.nomor_punggung, { exceptId: user.id });
  }

  await withUniqueFallback(() => user.update(data));
  return toSafeUser(user);
};

const approve = (id) =>
  withUniqueFallback(() =>
    sequelize.transaction(async (transaction) => {
      const user = await lockMember(id, transaction);
      if (user.status !== 'MENUNGGU') throw AppError.conflict('Akun tidak dalam status menunggu');
      await assertNomorTersedia(user.nomor_punggung, { exceptId: user.id, transaction });

      await user.update({ status: 'AKTIF' }, { transaction });
      await Notification.create(
        {
          user_id: user.id,
          tipe: 'PENGINGAT',
          judul: 'Pendaftaran disetujui',
          isi: 'Akun CourtHub kamu sudah aktif, silakan login.',
        },
        { transaction }
      );
      return toSafeUser(user);
    })
  );

const reject = (id, { alasan }) =>
  sequelize.transaction(async (transaction) => {
    const user = await lockMember(id, transaction);
    if (user.status !== 'MENUNGGU') throw AppError.conflict('Akun tidak dalam status menunggu');

    await user.update({ status: 'NONAKTIF' }, { transaction });
    const isi = 'Pendaftaran akun CourtHub kamu ditolak.';
    await Notification.create(
      {
        user_id: user.id,
        tipe: 'PENGINGAT',
        judul: 'Pendaftaran ditolak',
        isi: isEmpty(alasan) ? isi : `${isi} Alasan: ${alasan.trim()}`,
      },
      { transaction }
    );
    return toSafeUser(user);
  });

const deactivate = (id, actorId) =>
  sequelize.transaction(async (transaction) => {
    const pengurusAktif = await lockPengurusAktif(transaction);
    const user = await lockMember(id, transaction);
    if (user.id === actorId) throw AppError.badRequest('Tidak bisa menonaktifkan akun sendiri');
    if (user.status !== 'AKTIF') throw AppError.conflict('Akun tidak dalam status aktif');
    assertBukanPengurusTerakhir(
      user,
      pengurusAktif,
      'Tidak bisa menonaktifkan Pengurus aktif terakhir'
    );

    await user.update({ status: 'NONAKTIF', refresh_token_hash: null }, { transaction });
    return toSafeUser(user);
  });

const activate = (id) =>
  withUniqueFallback(() =>
    sequelize.transaction(async (transaction) => {
      const user = await lockMember(id, transaction);
      if (user.status !== 'NONAKTIF') throw AppError.conflict('Akun tidak dalam status nonaktif');
      await assertNomorTersedia(user.nomor_punggung, { exceptId: user.id, transaction });

      await user.update({ status: 'AKTIF' }, { transaction });
      return toSafeUser(user);
    })
  );

const changeRole = (id, { role }, actorId) =>
  sequelize.transaction(async (transaction) => {
    const pengurusAktif = await lockPengurusAktif(transaction);
    const user = await lockMember(id, transaction);
    if (user.status !== 'AKTIF') {
      throw AppError.conflict('Role hanya bisa diubah untuk akun aktif');
    }
    // Role sama: tidak ada yang berubah, sesi user tidak perlu dicabut
    if (user.role === role) return toSafeUser(user);

    if (role === 'ANGGOTA') {
      if (user.id === actorId) throw AppError.conflict('Tidak bisa menurunkan role akun sendiri');
      assertBukanPengurusTerakhir(
        user,
        pengurusAktif,
        'Tidak bisa menurunkan Pengurus aktif terakhir'
      );
    }

    await user.update({ role, refresh_token_hash: null }, { transaction });
    return toSafeUser(user);
  });

const resetPassword = async (id, actorId) => {
  const user = await findMember(id);
  if (user.id === actorId) {
    throw AppError.badRequest(
      'Tidak bisa reset password akun sendiri, gunakan menu ganti password (PUT /auth/password)'
    );
  }

  const passwordSementara = generateTempPassword();
  await user.update({
    password_hash: await bcrypt.hash(passwordSementara, BCRYPT_COST),
    harus_ganti_password: true,
    refresh_token_hash: null,
  });
  return { passwordSementara };
};

// { MENUNGGU, AKTIF, NONAKTIF }, termasuk Pengurus
const hitungPerStatus = async () => {
  const rows = await User.findAll({
    attributes: ['status', [fn('COUNT', col('id')), 'jumlah']],
    group: ['status'],
    raw: true,
  });
  return {
    ...Object.fromEntries(USER_STATUS.map((status) => [status, 0])),
    ...Object.fromEntries(rows.map((row) => [row.status, Number(row.jumlah)])),
  };
};

module.exports = {
  hitungPerStatus,
  findMember,
  lockMember,
  list,
  getById,
  create,
  update,
  approve,
  reject,
  deactivate,
  activate,
  changeRole,
  resetPassword,
};
