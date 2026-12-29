const crypto = require('crypto');
const { Op, fn, col } = require('sequelize');
const { sequelize, User, Schedule, AttendanceSession, Attendance } = require('../models');
const AppError = require('../utils/AppError');
const { ATTENDANCE_STATUS } = require('../constants/enums');
const {
  BATAS_TERLAMBAT_MENIT,
  KODE_CHARS,
  KODE_LENGTH,
  QR_PREFIX,
  REKAP_HARI,
} = require('../constants/attendance');
const { lockSchedule, punyaSesi, teksJadwal } = require('./schedule.service');
const {
  kirimKeUser,
  kirimKeSemuaAnggotaAktif,
  kirimKePengurusAktif,
} = require('./notification.service');
const { sekarangWib, waktuWib, tambahHari, formatJam } = require('../utils/tanggal');
const { toFotoUrl } = require('../utils/user');

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_ID = 2147483647; // batas INTEGER PostgreSQL
const TIPE_NOTIFIKASI = 'PENGINGAT';

const MSG_SESI_DITUTUP = 'Sesi presensi sudah ditutup';
const MSG_KODE_SALAH = 'Kode presensi tidak valid';
const MSG_SUDAH_PRESENSI = 'Kamu sudah melakukan presensi di sesi ini';

const SCHEDULE_FIELDS = ['id', 'tanggal', 'jam_mulai', 'jam_selesai', 'lokasi', 'materi', 'status'];
const USER_FIELDS = ['id', 'nama', 'nim', 'foto_path'];
const JADWAL = { model: Schedule, attributes: SCHEDULE_FIELDS, required: true };

const isEmpty = (value) =>
  value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
const toNullableText = (value) => (isEmpty(value) ? null : String(value).trim());
const escapeLike = (text) => text.replace(/[\\%_]/g, '\\$&');

// ---------- bentuk response ----------

const toJadwal = (schedule) => ({
  ...Object.fromEntries(SCHEDULE_FIELDS.map((field) => [field, schedule[field]])),
  jam_mulai: formatJam(schedule.jam_mulai),
  jam_selesai: formatJam(schedule.jam_selesai),
});

const toQrText = (kode) => `${QR_PREFIX}${kode}`;

// Memuat kode presensi, jadi hanya untuk Pengurus
const toSession = (session, schedule) => ({
  id: session.id,
  kode: session.kode,
  dibuka_pada: session.dibuka_pada,
  ditutup_pada: session.ditutup_pada,
  jadwal: toJadwal(schedule),
});

const toPresensi = ({ id, status, waktu, alasan }) => ({ id, status, waktu, alasan });

const toOrang = ({ id, nama, nim, foto_path }) => ({
  id,
  nama,
  nim,
  foto_url: toFotoUrl(foto_path),
});

// ---------- hitungan ----------

const ringkasanKosong = () =>
  Object.fromEntries(ATTENDANCE_STATUS.map((status) => [status.toLowerCase(), 0]));

// Jumlah per status, dikelompokkan menurut `field`: Map(nilai field -> { hadir, terlambat, ... })
const hitungPerStatus = async (field, { where, include = [], transaction } = {}) => {
  const rows = await Attendance.findAll({
    where,
    include,
    attributes: [field, 'status', [fn('COUNT', col('Attendance.id')), 'jumlah']],
    group: [col(`Attendance.${field}`), col('Attendance.status')],
    raw: true,
    transaction,
  });
  const hasil = new Map();
  for (const row of rows) {
    if (!hasil.has(row[field])) hasil.set(row[field], ringkasanKosong());
    hasil.get(row[field])[row.status.toLowerCase()] = Number(row.jumlah);
  }
  return hasil;
};

const denganTotal = (jumlah = ringkasanKosong()) => ({
  ...jumlah,
  total: Object.values(jumlah).reduce((a, b) => a + b, 0),
});

const ringkasanSesi = async (sessionId, transaction) =>
  denganTotal(
    (await hitungPerStatus('session_id', { where: { session_id: sessionId }, transaction })).get(
      sessionId
    )
  );

const denganPersentase = (totalSesi, jumlah = ringkasanKosong()) => ({
  total_sesi: totalSesi,
  ...jumlah,
  persentase_kehadiran:
    totalSesi === 0
      ? 0
      : Math.round(((jumlah.hadir + jumlah.terlambat) * 1000) / totalSesi) / 10,
});

// ---------- pencarian ----------

const findById = async (model, id, pesan, options = {}) => {
  const valid = /^\d+$/.test(String(id)) && Number(id) <= MAX_ID;
  const row = valid ? await model.findByPk(Number(id), options) : null;
  if (!row) throw AppError.notFound(pesan);
  return row;
};

const findSession = (id, options) =>
  findById(AttendanceSession, id, 'Sesi presensi tidak ditemukan', options);

// Mencatat presensi memakai SHARE (boleh bersamaan), menutup sesi memakai UPDATE (sendirian).
// Jadi tidak ada presensi yang masuk setelah daftar ALPA dihitung.
const lockSession = (id, lock, transaction) => findSession(id, { transaction, lock });

const assertTerbuka = (session) => {
  if (session.ditutup_pada) throw AppError.conflict(MSG_SESI_DITUTUP);
};

const assertUrut = (dari, sampai) => {
  if (dari && sampai && dari > sampai) {
    throw AppError.badRequest('Tanggal dari tidak boleh setelah tanggal sampai');
  }
};

const filterTanggal = ({ dari, sampai }) => {
  assertUrut(dari, sampai);
  return {
    ...(dari ? { [Op.gte]: dari } : {}),
    ...(sampai ? { [Op.lte]: sampai } : {}),
  };
};

// Default: 30 hari terakhir
const buatPeriode = (query) => {
  const sampai = query.sampai || sekarangWib().tanggal;
  const dari = query.dari || tambahHari(sampai, 1 - REKAP_HARI);
  assertUrut(dari, sampai);
  return { dari, sampai };
};

const jadwalDalam = (periode) => ({ ...JADWAL, where: { tanggal: filterTanggal(periode) } });

// Rekap dan riwayat hanya menghitung sesi yang sudah ditutup
const hitungSesiDitutup = (periode) =>
  AttendanceSession.count({
    where: { ditutup_pada: { [Op.ne]: null } },
    include: [{ ...jadwalDalam(periode), attributes: [] }],
  });

const presensiSesiDitutup = (periode) => [
  {
    model: AttendanceSession,
    attributes: [],
    required: true,
    where: { ditutup_pada: { [Op.ne]: null } },
    include: [{ ...jadwalDalam(periode), attributes: [] }],
  },
];

const buatHalaman = (query) => {
  const page = Number(query.page) || 1;
  const limit = Math.min(Number(query.limit) || DEFAULT_LIMIT, MAX_LIMIT);
  return {
    options: { limit, offset: (page - 1) * limit },
    pagination: (total) => ({ page, limit, total, totalPages: Math.ceil(total / limit) }),
  };
};

// ---------- kode & status ----------

const buatKode = async (transaction) => {
  for (;;) {
    const kode = Array.from(
      { length: KODE_LENGTH },
      () => KODE_CHARS[crypto.randomInt(KODE_CHARS.length)]
    ).join('');
    if ((await AttendanceSession.count({ where: { kode }, transaction })) === 0) return kode;
  }
};

// Menerima "ABC234" atau isi QR "COURTHUB:ABC234", huruf besar/kecil bebas
const bacaKode = (teks) => {
  const upper = teks.trim().toUpperCase();
  const kode = upper.startsWith(QR_PREFIX) ? upper.slice(QR_PREFIX.length) : upper;
  if (!/^[A-Z0-9]{6}$/.test(kode)) throw AppError.badRequest(MSG_KODE_SALAH);
  return kode;
};

const tentukanStatus = (schedule, now) => {
  const batas =
    waktuWib(schedule.tanggal, schedule.jam_mulai).getTime() + BATAS_TERLAMBAT_MENIT * 60 * 1000;
  return now.getTime() > batas ? 'TERLAMBAT' : 'HADIR';
};

// Menjalankan `simpan` (yang meng-insert satu baris presensi) dan mengubah pelanggaran unik
// (session_id, user_id) menjadi 409 berisi presensi yang sudah tercatat. Constraint database
// yang memutuskan, jadi dua request bersamaan pun tidak bisa menghasilkan dua baris.
const cegahGanda = async (sessionId, userId, pesan, simpan) => {
  try {
    return await simpan();
  } catch (err) {
    if (err.name !== 'SequelizeUniqueConstraintError') throw err;
    const ada = await Attendance.findOne({ where: { session_id: sessionId, user_id: userId } });
    throw AppError.conflict(pesan, ada && toPresensi(ada));
  }
};

// ---------- Pengurus ----------

const openSession = (scheduleId) =>
  sequelize.transaction(async (transaction) => {
    // Baris jadwal dikunci supaya dua permintaan bersamaan tidak membuat dua sesi
    const schedule = await lockSchedule(scheduleId, transaction);
    if (schedule.status === 'DIBATALKAN') throw AppError.conflict('Jadwal sudah dibatalkan');
    if (await punyaSesi(schedule.id, transaction)) {
      throw AppError.conflict('Jadwal ini sudah memiliki sesi presensi');
    }
    if (schedule.tanggal !== sekarangWib().tanggal) {
      throw AppError.conflict('Sesi hanya bisa dibuka pada hari jadwal');
    }

    const session = await AttendanceSession.create(
      {
        schedule_id: schedule.id,
        kode: await buatKode(transaction),
        dibuka_pada: new Date(),
        ditutup_pada: null,
      },
      { transaction }
    );
    await kirimKeSemuaAnggotaAktif(
      'Presensi dibuka',
      `Presensi latihan ${teksJadwal(schedule)} sudah dibuka.`,
      TIPE_NOTIFIKASI,
      transaction
    );

    return { session: toSession(session, schedule), qrText: toQrText(session.kode) };
  });

const closeSession = (id) =>
  sequelize.transaction(async (transaction) => {
    const session = await lockSession(id, transaction.LOCK.UPDATE, transaction);
    assertTerbuka(session);

    const ditutupPada = new Date();
    await session.update({ ditutup_pada: ditutupPada }, { transaction });

    const belum = await belumPresensi(session.id, transaction);
    await Attendance.bulkCreate(
      belum.map((user) => ({
        session_id: session.id,
        user_id: user.id,
        status: 'ALPA',
        waktu: ditutupPada,
      })),
      { transaction, validate: true }
    );
    return ringkasanSesi(session.id, transaction);
  });

// User AKTIF yang belum punya baris presensi di sesi ini
const belumPresensi = async (sessionId, transaction) => {
  const sudah = await Attendance.findAll({
    where: { session_id: sessionId },
    attributes: ['user_id'],
    transaction,
  });
  return User.findAll({
    where: { status: 'AKTIF', id: { [Op.notIn]: sudah.map((row) => row.user_id) } },
    attributes: USER_FIELDS,
    order: [['nama', 'ASC'], ['id', 'ASC']],
    transaction,
  });
};

const listSessions = async (query) => {
  const where = {};
  if (query.status === 'terbuka') where.ditutup_pada = null;
  if (query.status === 'ditutup') where.ditutup_pada = { [Op.ne]: null };

  const { options, pagination } = buatHalaman(query);
  const { rows, count } = await AttendanceSession.findAndCountAll({
    where,
    include: [jadwalDalam(query)],
    order: [['dibuka_pada', 'DESC'], ['id', 'DESC']],
    ...options,
  });

  const jumlah = await hitungPerStatus('session_id', {
    where: { session_id: rows.map((row) => row.id) },
  });
  return {
    items: rows.map((row) => ({
      ...toSession(row, row.Schedule),
      ringkasan: denganTotal(jumlah.get(row.id)),
    })),
    pagination: pagination(count),
  };
};

const getSession = async (id) => {
  const session = await findSession(id, { include: [JADWAL] });
  const [rows, belum] = await Promise.all([
    Attendance.findAll({
      where: { session_id: session.id },
      include: [{ model: User, attributes: USER_FIELDS, required: true }],
      order: [[User, 'nama', 'ASC'], ['id', 'ASC']],
    }),
    session.ditutup_pada ? [] : belumPresensi(session.id),
  ]);

  const jumlah = ringkasanKosong();
  rows.forEach((row) => {
    jumlah[row.status.toLowerCase()] += 1;
  });
  return {
    session: toSession(session, session.Schedule),
    qrText: toQrText(session.kode),
    ringkasan: denganTotal(jumlah),
    attendances: rows.map((row) => ({ ...toPresensi(row), user: toOrang(row.User) })),
    belum_presensi: belum.map(toOrang),
  };
};

// Pengurus boleh mencatat atau mengoreksi walau sesi sudah ditutup (REQ-ATT-6)
const createRecord = async (sessionId, { user_id: userId, status, alasan }) => {
  const session = await findSession(sessionId);
  const user = await findById(User, userId, 'Anggota tidak ditemukan');
  if (user.status !== 'AKTIF') throw AppError.conflict('Anggota tidak aktif');

  return cegahGanda(session.id, user.id, 'Anggota ini sudah memiliki catatan presensi di sesi ini', () =>
    sequelize.transaction(async (transaction) => {
      await lockSession(session.id, transaction.LOCK.SHARE, transaction);
      const row = await Attendance.create(
        {
          session_id: session.id,
          user_id: user.id,
          status,
          waktu: new Date(),
          alasan: toNullableText(alasan),
        },
        { transaction }
      );
      return { ...toPresensi(row), user: toOrang(user) };
    })
  );
};

const updateRecord = (id, { status, alasan }) =>
  sequelize.transaction(async (transaction) => {
    const row = await findById(Attendance, id, 'Data presensi tidak ditemukan', {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    const user = await User.findByPk(row.user_id, { attributes: USER_FIELDS, transaction });

    // Alasan lama tidak dipertahankan: alasan izin tidak berlaku lagi untuk status yang baru
    const statusLama = row.status;
    row.set({ status, alasan: toNullableText(alasan) });
    if (row.changed()) {
      await row.save({ transaction });
      const session = await findSession(row.session_id, { include: [JADWAL], transaction });
      const latihan = `latihan ${teksJadwal(session.Schedule)}`;
      await kirimKeUser(
        [row.user_id],
        'Status presensi diperbarui',
        statusLama === status
          ? `Alasan ${status} kamu pada ${latihan} diperbarui.`
          : `Status presensi kamu pada ${latihan} diubah dari ${statusLama} menjadi ${status}.`,
        TIPE_NOTIFIKASI,
        transaction
      );
    }
    return { ...toPresensi(row), user: toOrang(user) };
  });

// [{ user, rekap }] untuk user yang cocok dengan `where`, persentase tertinggi dulu
const rekapPerUser = async (periode, where, attributes = USER_FIELDS) => {
  const [users, totalSesi, jumlah] = await Promise.all([
    User.findAll({ where, attributes }),
    hitungSesiDitutup(periode),
    hitungPerStatus('user_id', { include: presensiSesiDitutup(periode) }),
  ]);

  const items = users
    .map((user) => ({ user, rekap: denganPersentase(totalSesi, jumlah.get(user.id)) }))
    .sort(
      (a, b) =>
        b.rekap.persentase_kehadiran - a.rekap.persentase_kehadiran ||
        a.user.nama.localeCompare(b.user.nama, 'id') ||
        a.user.id - b.user.id
    );
  return { totalSesi, items };
};

// Rekap semua user AKTIF beserta rata-rata persentasenya (0 jika belum ada sesi yang ditutup)
const rekapTim = async (periode) => {
  const { totalSesi, items } = await rekapPerUser(periode, { status: 'AKTIF' }, [
    ...USER_FIELDS,
    'angkatan',
    'posisi',
  ]);
  const total = items.reduce((jumlah, { rekap }) => jumlah + rekap.persentase_kehadiran, 0);
  return {
    jumlah_sesi: totalSesi,
    rata_kehadiran: items.length === 0 ? 0 : Math.round((total * 10) / items.length) / 10,
    items,
  };
};

const recap = async (query) => {
  const periode = buatPeriode(query);
  const where = { status: 'AKTIF' };
  if (!isEmpty(query.q)) {
    const pattern = `%${escapeLike(query.q.trim())}%`;
    where[Op.or] = [{ nama: { [Op.iLike]: pattern } }, { nim: { [Op.iLike]: pattern } }];
  }

  const { items } = await rekapPerUser(periode, where);
  return { periode, items: items.map(({ user, rekap }) => ({ ...toOrang(user), ...rekap })) };
};

// Map(user id -> persentase kehadiran 30 hari terakhir). null jika belum ada sesi yang ditutup,
// supaya analisis AI tidak menganggapnya 0%.
const persentaseKehadiran = async (userIds) => {
  const periode = buatPeriode({});
  const [totalSesi, jumlah] = await Promise.all([
    hitungSesiDitutup(periode),
    hitungPerStatus('user_id', {
      where: { user_id: userIds },
      include: presensiSesiDitutup(periode),
    }),
  ]);
  return new Map(
    userIds.map((id) => [
      id,
      totalSesi === 0 ? null : denganPersentase(totalSesi, jumlah.get(id)).persentase_kehadiran,
    ])
  );
};

// ---------- semua role ----------

const getActiveSession = async (user) => {
  const session = await AttendanceSession.findOne({
    where: { ditutup_pada: null },
    include: [{ ...JADWAL, where: { tanggal: sekarangWib().tanggal } }],
    order: [['dibuka_pada', 'DESC'], ['id', 'DESC']],
  });
  if (!session) return null;

  const presensi = await Attendance.findOne({
    where: { session_id: session.id, user_id: user.id },
  });
  const { kode, ...tanpaKode } = toSession(session, session.Schedule);
  return {
    // Kode hanya untuk Pengurus. Kalau Anggota menerimanya, mereka bisa presensi tanpa datang.
    session: user.role === 'PENGURUS' ? { ...tanpaKode, kode } : tanpaKode,
    ...(user.role === 'PENGURUS' ? { qrText: toQrText(kode) } : {}),
    presensi: presensi && toPresensi(presensi),
  };
};

const scan = async (userId, teks) => {
  const session = await AttendanceSession.findOne({
    where: { kode: bacaKode(teks) },
    include: [JADWAL],
  });
  if (!session) throw AppError.badRequest(MSG_KODE_SALAH);
  assertTerbuka(session);

  return cegahGanda(session.id, userId, MSG_SUDAH_PRESENSI, () =>
    sequelize.transaction(async (transaction) => {
      const waktu = new Date();
      assertTerbuka(await lockSession(session.id, transaction.LOCK.SHARE, transaction));
      const row = await Attendance.create(
        {
          session_id: session.id,
          user_id: userId,
          status: tentukanStatus(session.Schedule, waktu),
          waktu,
        },
        { transaction }
      );
      return { status: row.status, waktu: row.waktu, jadwal: toJadwal(session.Schedule) };
    })
  );
};

const requestPermission = (userId, { session_id: sessionId, status, alasan }) =>
  cegahGanda(Number(sessionId), userId, MSG_SUDAH_PRESENSI, () =>
    sequelize.transaction(async (transaction) => {
      const session = await lockSession(sessionId, transaction.LOCK.SHARE, transaction);
      assertTerbuka(session);

      const row = await Attendance.create(
        {
          session_id: session.id,
          user_id: userId,
          status,
          waktu: new Date(),
          alasan: toNullableText(alasan),
        },
        { transaction }
      );
      const [user, schedule] = [
        await User.findByPk(userId, { attributes: USER_FIELDS, transaction }),
        await Schedule.findByPk(session.schedule_id, { attributes: SCHEDULE_FIELDS, transaction }),
      ];
      await kirimKePengurusAktif(
        `Pengajuan ${status.toLowerCase()}`,
        `${user.nama} mengajukan ${status.toLowerCase()} untuk latihan ` +
          `${teksJadwal(schedule)}. Alasan: ${row.alasan}`,
        TIPE_NOTIFIKASI,
        transaction
      );
      return { ...toPresensi(row), jadwal: toJadwal(schedule) };
    })
  );

// Default: 30 hari terakhir
const ringkasanUser = async (userId, periode = buatPeriode({})) => {
  const [totalSesi, jumlah] = await Promise.all([
    hitungSesiDitutup(periode),
    hitungPerStatus('user_id', {
      where: { user_id: userId },
      include: presensiSesiDitutup(periode),
    }),
  ]);
  return denganPersentase(totalSesi, jumlah.get(userId));
};

const history = async (userId, query) => {
  const periode = buatPeriode(query);
  const { options, pagination } = buatHalaman(query);

  const [{ rows, count }, ringkasan] = await Promise.all([
    Attendance.findAndCountAll({
      where: { user_id: userId },
      include: [{ model: AttendanceSession, required: true, include: [jadwalDalam(periode)] }],
      order: [
        [AttendanceSession, Schedule, 'tanggal', 'DESC'],
        [AttendanceSession, Schedule, 'jam_mulai', 'DESC'],
        ['id', 'DESC'],
      ],
      ...options,
    }),
    ringkasanUser(userId, periode),
  ]);

  return {
    periode,
    ringkasan,
    items: rows.map((row) => {
      const { tanggal, jam_mulai, jam_selesai, lokasi } = toJadwal(row.AttendanceSession.Schedule);
      return {
        ...toPresensi(row),
        session_id: row.session_id,
        tanggal,
        jam_mulai,
        jam_selesai,
        lokasi,
      };
    }),
    pagination: pagination(count),
  };
};

module.exports = {
  openSession,
  closeSession,
  listSessions,
  getSession,
  createRecord,
  updateRecord,
  recap,
  rekapTim,
  ringkasanUser,
  persentaseKehadiran,
  getActiveSession,
  scan,
  requestPermission,
  history,
  tentukanStatus,
};
