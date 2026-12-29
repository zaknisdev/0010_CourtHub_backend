'use strict';

// Data demo untuk presentasi: npm run db:seed:demo, dibatalkan dengan npm run db:seed:demo:undo.
// Tidak ikut npm run db:seed, karena sequelize-cli tidak membuka subfolder.
//
// Penanda: email user berakhiran @demo.courthub.id; lokasi jadwal & pertandingan serta periode
// tagihan berawalan "[DEMO] ". Jangan pakai penanda itu untuk data asli.

const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const {
  sequelize,
  User,
  Schedule,
  AttendanceSession,
  Attendance,
  Match,
  MatchRoster,
  PlayerStat,
  Fee,
  FeePayment,
  Notification,
  AiAnalysis,
} = require('../../models');
const { hapusFileLama, hapusFileBukti } = require('../../utils/fileStorage');
const { BCRYPT_COST } = require('../../utils/user');
const { DOMAIN_EMAIL, TANDA, buatData } = require('./data/buatData');

const USER_DEMO = { email: { [Op.like]: `%${DOMAIN_EMAIL}` } };
const berawalanTanda = { [Op.like]: `${TANDA}%` };

const bacaPassword = () => {
  const password = process.env.DEMO_PASSWORD || '';
  if (password.length < 8 || Buffer.byteLength(password) > 72) {
    throw new Error('Isi DEMO_PASSWORD di .env (8 karakter sampai 72 byte) sebelum menjalankan seeder demo');
  }
  return password;
};

// Seed dan undo bergantian, dan semuanya berhasil atau semuanya batal
const jalankan = async (kerjakan) => {
  try {
    return await sequelize.transaction(async (transaction) => {
      await sequelize.query("SELECT pg_advisory_xact_lock(hashtext('seeder.demo'))", { transaction });
      return kerjakan(transaction);
    });
  } finally {
    await sequelize.close();
  }
};

const idDari = async (model, where, transaction) =>
  (await model.findAll({ where, attributes: ['id'], raw: true, transaction })).map((row) => row.id);

// Nomor punggung unik di antara user AKTIF, jadi yang sudah dipakai anggota asli diganti
const hindariNomorTerpakai = async (users, transaction) => {
  const asli = await User.findAll({
    where: { status: 'AKTIF', nomor_punggung: { [Op.ne]: null } },
    attributes: ['nomor_punggung'],
    raw: true,
    transaction,
  });
  const terpakai = new Set(asli.map((row) => row.nomor_punggung));
  const cadangan = Array.from({ length: 100 }, (_, i) => i).filter(
    (n) => !terpakai.has(n) && !users.some((user) => user.nomor_punggung === n)
  );
  return users.map((user) =>
    terpakai.has(user.nomor_punggung) ? { ...user, nomor_punggung: cadangan.pop() } : user
  );
};

const isi = async (password, transaction) => {
  const data = buatData();
  const opsi = { transaction, validate: true };

  const password_hash = await bcrypt.hash(password, BCRYPT_COST);
  const users = await User.bulkCreate(
    (await hindariNomorTerpakai(data.users, transaction)).map((user) => ({ ...user, password_hash })),
    { ...opsi, returning: ['id', 'email'] }
  );
  const idUser = new Map(users.map((user) => [user.email, user.id]));
  const denganUser = ({ email, ...row }) => ({ ...row, user_id: idUser.get(email) });

  for (const { jadwal, sesi } of data.latihan) {
    const schedule = await Schedule.create(jadwal, { transaction });
    if (sesi) {
      const { presensi, ...kolom } = sesi;
      const session = await AttendanceSession.create(
        { ...kolom, schedule_id: schedule.id },
        { transaction }
      );
      await Attendance.bulkCreate(
        presensi.map((row) => ({ ...denganUser(row), session_id: session.id })),
        opsi
      );
    }
  }

  for (const { match, roster, statistik } of data.pertandingan) {
    const { id } = await Match.create(match, { transaction });
    await MatchRoster.bulkCreate(roster.map((email) => denganUser({ email, match_id: id })), opsi);
    await PlayerStat.bulkCreate(statistik.map((row) => ({ ...denganUser(row), match_id: id })), opsi);
  }

  const verifier = idUser.get(data.emailPengurus);
  for (const { fee, pembayaran } of data.tagihan) {
    const { id } = await Fee.create(fee, { transaction });
    await FeePayment.bulkCreate(
      pembayaran.map((row) => ({
        ...denganUser(row),
        fee_id: id,
        verified_by: row.status === 'LUNAS' ? verifier : null,
      })),
      opsi
    );
  }

  await Notification.bulkCreate(data.notifikasi.map(denganUser), opsi);
  return (
    `${users.length} akun, ${data.latihan.length} jadwal, ${data.pertandingan.length} pertandingan, ` +
    `${data.tagihan.length} tagihan, ${data.notifikasi.length} notifikasi`
  );
};

// Yang dihapus: data bertanda, ditambah semua catatan milik akun demo. Catatan itu bisa saja ada di
// jadwal, pertandingan, atau tagihan asli yang dibuat selama demo; data aslinya sendiri tetap ada.
const hapus = async (transaction) => {
  const userIds = await idDari(User, USER_DEMO, transaction);
  const scheduleIds = await idDari(Schedule, { lokasi: berawalanTanda }, transaction);
  const sessionIds = await idDari(AttendanceSession, { schedule_id: scheduleIds }, transaction);
  const matchIds = await idDari(Match, { lokasi: berawalanTanda }, transaction);
  const feeIds = await idDari(Fee, { periode: berawalanTanda }, transaction);

  const milikDemo = (kolom, ids) => ({ [Op.or]: [{ user_id: userIds }, { [kolom]: ids }] });
  const bayarDemo = milikDemo('fee_id', feeIds);
  const [foto, bukti] = [
    await User.findAll({ where: { id: userIds, foto_path: { [Op.ne]: null } }, transaction }),
    await FeePayment.findAll({
      where: { [Op.and]: [bayarDemo, { bukti_path: { [Op.ne]: null } }] },
      transaction,
    }),
  ];

  const destroy = (model, where) => model.destroy({ where, transaction });
  await destroy(AiAnalysis, {
    [Op.or]: [{ target_user_id: userIds }, { created_by: userIds }, { match_id: matchIds }],
  });
  await destroy(Notification, { user_id: userIds });
  await destroy(PlayerStat, milikDemo('match_id', matchIds));
  await destroy(MatchRoster, milikDemo('match_id', matchIds));
  await destroy(Match, { id: matchIds });
  await destroy(Attendance, milikDemo('session_id', sessionIds));
  await destroy(AttendanceSession, { id: sessionIds });
  await destroy(Schedule, { id: scheduleIds });
  await destroy(FeePayment, bayarDemo);
  // Pembayaran asli yang diverifikasi Pengurus demo tetap LUNAS, hanya nama verifikatornya hilang
  const [dilepas] = await FeePayment.update(
    { verified_by: null },
    { where: { verified_by: userIds }, transaction }
  );
  await destroy(Fee, { id: feeIds });
  await destroy(User, { id: userIds });

  return {
    ringkasan:
      `${userIds.length} akun, ${scheduleIds.length} jadwal, ${matchIds.length} pertandingan, ` +
      `${feeIds.length} tagihan`,
    dilepas,
    foto: foto.map((user) => user.foto_path),
    bukti: bukti.map((payment) => payment.bukti_path),
  };
};

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up() {
    const hasil = await jalankan(async (transaction) => {
      const password = bacaPassword();
      if ((await User.count({ where: USER_DEMO, transaction })) > 0) return null;
      return isi(password, transaction);
    });
    console.log(
      hasil
        ? `Data demo dibuat: ${hasil}. Password semua akun = DEMO_PASSWORD.`
        : 'Data demo sudah ada, dilewati. Untuk membuat ulang, jalankan db:seed:demo:undo dulu.'
    );
  },

  async down() {
    const { ringkasan, dilepas, foto, bukti } = await jalankan(hapus);
    // File baru dihapus setelah transaksi berhasil
    await Promise.all([...foto.map(hapusFileLama), ...bukti.map(hapusFileBukti)]);
    console.log(`Data demo dihapus: ${ringkasan}.`);
    if (dilepas > 0) console.log(`${dilepas} pembayaran asli kehilangan nama verifikator demo.`);
  },
};
