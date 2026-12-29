const { Op, fn, col } = require('sequelize');
const { sequelize, Fee, FeePayment, User } = require('../models');
const AppError = require('../utils/AppError');
const { kirimKeUser, kirimKePengurusAktif } = require('./notification.service');
const { toBuktiPath, namaFileBukti, hapusFileBukti } = require('../utils/fileStorage');
const {
  isEmpty,
  mengandung,
  filterTanggal,
  buatHalaman,
  findByIdOrFail,
} = require('../utils/query');
const { formatRupiah } = require('../utils/rupiah');
const { sekarangWib, formatTanggal } = require('../utils/tanggal');
const { toFotoUrl } = require('../utils/user');

const TIPE_NOTIFIKASI = 'IURAN';
const MSG_PERIODE = 'Tagihan periode ini sudah ada';
const MSG_TANPA_BUKTI = 'Bukti pembayaran tidak ditemukan';
const MSG_BUKAN_MENUNGGU = 'Pembayaran tidak dalam status menunggu verifikasi';

const URUT_TERBARU = [['jatuh_tempo', 'DESC'], ['id', 'DESC']];
const ORANG_FIELDS = ['id', 'nama', 'nim', 'foto_path'];

// ---------- response ----------

const toOrang = ({ id, nama, nim, foto_path }) => ({ id, nama, nim, foto_url: toFotoUrl(foto_path) });

const toTagihan = ({ id, periode, nominal, jatuh_tempo }) => ({ id, periode, nominal, jatuh_tempo });

// `tanggal` disimpan sebagai waktu lengkap, tapi dikirim sebagai tanggal WIB "YYYY-MM-DD"
const toStatusBayar = (payment) => ({
  id: payment.id,
  status: payment.status,
  metode: payment.metode,
  tanggal: payment.tanggal && sekarangWib(payment.tanggal).tanggal,
  alasan_tolak: payment.alasan_tolak,
  adaBukti: Boolean(payment.bukti_path),
});

const toPembayaran = (payment) => ({
  ...toStatusBayar(payment),
  verifier: payment.verifier && { id: payment.verifier.id, nama: payment.verifier.nama },
  anggota: toOrang(payment.anggota),
});

const INCLUDE_ORANG = [
  { model: User, as: 'anggota', attributes: ORANG_FIELDS },
  { model: User, as: 'verifier', attributes: ['id', 'nama'] },
];

// ---------- ringkasan ----------

// Map(fee_id -> { BELUM_BAYAR, MENUNGGU_VERIFIKASI, LUNAS })
const hitungStatus = async (feeIds, transaction) => {
  const jumlah = new Map(feeIds.map((id) => [id, {}]));
  if (feeIds.length === 0) return jumlah;

  const rows = await FeePayment.findAll({
    where: { fee_id: feeIds },
    attributes: ['fee_id', 'status', [fn('COUNT', col('id')), 'jumlah']],
    group: ['fee_id', 'status'],
    raw: true,
    transaction,
  });
  rows.forEach((row) => {
    jumlah.get(row.fee_id)[row.status] = Number(row.jumlah);
  });
  return jumlah;
};

const denganRingkasan = async (fees, transaction) => {
  const jumlah = await hitungStatus(fees.map((fee) => fee.id), transaction);
  return fees.map((fee) => {
    const { LUNAS = 0, MENUNGGU_VERIFIKASI = 0, BELUM_BAYAR = 0 } = jumlah.get(fee.id);
    const total = LUNAS + MENUNGGU_VERIFIKASI + BELUM_BAYAR;
    return {
      ...toTagihan(fee),
      ringkasan: {
        jumlah_tagihan: total,
        lunas: LUNAS,
        menunggu: MENUNGGU_VERIFIKASI,
        belum_bayar: BELUM_BAYAR,
        total_tagihan: fee.nominal * total,
        total_terbayar: fee.nominal * LUNAS,
      },
    };
  });
};

// ---------- pencarian & kunci ----------

const findFee = (id, options) => findByIdOrFail(Fee, id, 'Tagihan tidak ditemukan', options);
const findPayment = (id, options) =>
  findByIdOrFail(FeePayment, id, 'Pembayaran tidak ditemukan', options);

// Mengubah tagihan (nominal, hapus, sync) mengunci baris fee secara eksklusif, sedangkan mengubah
// pembayaran menguncinya bersama (SHARE). Jadi pemeriksaan "sudah ada yang LUNAS" tetap benar
// sampai transaksi selesai, tapi pembayaran anggota lain tidak saling menunggu.
const lockFee = (id, transaction) => findFee(id, { transaction, lock: transaction.LOCK.UPDATE });

const lockPayment = async (id, transaction) => {
  const { fee_id } = await findPayment(id, { transaction });
  const fee = await Fee.findByPk(fee_id, { transaction, lock: transaction.LOCK.SHARE });
  // Dibaca ulang setelah fee terkunci: statusnya bisa berubah, atau barisnya terhapus (404)
  const payment = await findPayment(id, { transaction, lock: transaction.LOCK.UPDATE });
  return { fee, payment };
};

const adaLunas = async (feeId, transaction) =>
  (await FeePayment.count({ where: { fee_id: feeId, status: 'LUNAS' }, transaction })) > 0;

// Tabel fees tidak punya unique constraint untuk periode, jadi pemeriksaan dan penyimpanannya
// dibuat bergantian dengan advisory lock. Huruf besar/kecil dianggap sama.
const assertPeriodeUnik = async (periode, exceptId, transaction) => {
  await sequelize.query("SELECT pg_advisory_xact_lock(hashtext('fees.periode'))", { transaction });
  const jumlah = await Fee.count({
    where: {
      [Op.and]: [sequelize.where(fn('LOWER', col('periode')), periode.toLowerCase())],
      ...(exceptId ? { id: { [Op.ne]: exceptId } } : {}),
    },
    transaction,
  });
  if (jumlah > 0) throw AppError.conflict(MSG_PERIODE);
};

const tagihUser = async (fee, userIds, transaction) => {
  await FeePayment.bulkCreate(
    userIds.map((userId) => ({ fee_id: fee.id, user_id: userId, status: 'BELUM_BAYAR' })),
    { transaction, validate: true }
  );
  return kirimKeUser(
    userIds,
    'Tagihan iuran baru',
    `Tagihan iuran ${fee.periode}: ${formatRupiah(fee.nominal)}, jatuh tempo ${formatTanggal(fee.jatuh_tempo)}`,
    TIPE_NOTIFIKASI,
    transaction
  );
};

const idUserAktif = async (transaction) =>
  (await User.findAll({ where: { status: 'AKTIF' }, attributes: ['id'], transaction })).map(
    (user) => user.id
  );

// ---------- tagihan ----------

const list = async (query) => {
  const { options, pagination } = buatHalaman(query);
  const { rows, count } = await Fee.findAndCountAll({
    where: isEmpty(query.q) ? {} : { periode: mengandung(query.q) },
    order: URUT_TERBARU,
    ...options,
  });
  return { items: await denganRingkasan(rows), pagination: pagination(count) };
};

// Ringkasan selalu untuk seluruh tagihan, tidak mengikuti filter daftar pembayaran
const getById = async (id, query) => {
  const fee = await findFee(id);

  const where = { fee_id: fee.id };
  if (!isEmpty(query.status)) where.status = query.status;
  if (!isEmpty(query.q)) {
    const cari = mengandung(query.q);
    where[Op.or] = [{ '$anggota.nama$': cari }, { '$anggota.nim$': cari }];
  }

  const [[tagihan], pembayaran] = await Promise.all([
    denganRingkasan([fee]),
    FeePayment.findAll({
      where,
      include: INCLUDE_ORANG,
      order: [[{ model: User, as: 'anggota' }, 'nama', 'ASC'], ['id', 'ASC']],
    }),
  ]);
  return { ...tagihan, pembayaran: pembayaran.map(toPembayaran) };
};

const create = (input) =>
  sequelize.transaction(async (transaction) => {
    const periode = input.periode.trim();
    await assertPeriodeUnik(periode, null, transaction);
    const fee = await Fee.create(
      { periode, nominal: input.nominal, jatuh_tempo: input.jatuh_tempo },
      { transaction }
    );
    const jumlah = await tagihUser(fee, await idUserAktif(transaction), transaction);
    return { fee: toTagihan(fee), jumlah_tagihan: jumlah };
  });

const update = (id, input) =>
  sequelize.transaction(async (transaction) => {
    const fee = await lockFee(id, transaction);
    const data = {};

    if (input.periode !== undefined) {
      data.periode = input.periode.trim();
      await assertPeriodeUnik(data.periode, fee.id, transaction);
    }
    if (input.jatuh_tempo !== undefined) data.jatuh_tempo = input.jatuh_tempo;
    // Nominal yang sama boleh ikut dikirim walau sudah ada yang lunas
    if (input.nominal !== undefined && input.nominal !== fee.nominal) {
      if (await adaLunas(fee.id, transaction)) {
        throw AppError.conflict('Nominal tidak bisa diubah karena sudah ada pembayaran lunas');
      }
      data.nominal = input.nominal;
    }

    await fee.update(data, { transaction });
    const [tagihan] = await denganRingkasan([fee], transaction);
    return tagihan;
  });

const remove = async (id) => {
  const buktiPaths = await sequelize.transaction(async (transaction) => {
    const fee = await lockFee(id, transaction);
    if (await adaLunas(fee.id, transaction)) {
      throw AppError.conflict('Tagihan yang sudah memiliki pembayaran lunas tidak dapat dihapus');
    }
    const denganBukti = await FeePayment.findAll({
      where: { fee_id: fee.id, bukti_path: { [Op.ne]: null } },
      attributes: ['bukti_path'],
      transaction,
    });
    await FeePayment.destroy({ where: { fee_id: fee.id }, transaction });
    await fee.destroy({ transaction });
    return denganBukti.map((payment) => payment.bukti_path);
  });

  // File baru dihapus setelah transaksi berhasil
  await Promise.all(buktiPaths.map(hapusFileBukti));
};

const sync = (id) =>
  sequelize.transaction(async (transaction) => {
    const fee = await lockFee(id, transaction);
    const punya = new Set(
      (
        await FeePayment.findAll({
          where: { fee_id: fee.id },
          attributes: ['user_id'],
          transaction,
        })
      ).map((payment) => payment.user_id)
    );
    const baru = (await idUserAktif(transaction)).filter((userId) => !punya.has(userId));
    return { ditambahkan: await tagihUser(fee, baru, transaction) };
  });

// ---------- pembayaran oleh Pengurus ----------

// `kerjakan(payment, fee, transaction)` memeriksa status lalu mengubah pembayaran
const ubahPembayaran = (id, kerjakan) =>
  sequelize.transaction(async (transaction) => {
    const { fee, payment } = await lockPayment(id, transaction);
    await kerjakan(payment, fee, transaction);
    return toPembayaran(await FeePayment.findByPk(payment.id, { include: INCLUDE_ORANG, transaction }));
  });

const beriTahuAnggota = (payment, judul, isi, transaction) =>
  kirimKeUser([payment.user_id], judul, isi, TIPE_NOTIFIKASI, transaction);

const lunas = (metode, verifierId) => ({
  status: 'LUNAS',
  metode,
  verified_by: verifierId,
  tanggal: new Date(),
  alasan_tolak: null,
});

const verify = (id, verifierId) =>
  ubahPembayaran(id, async (payment, fee, transaction) => {
    if (payment.status !== 'MENUNGGU_VERIFIKASI') throw AppError.conflict(MSG_BUKAN_MENUNGGU);
    await payment.update(lunas('TRANSFER', verifierId), { transaction });
    await beriTahuAnggota(
      payment,
      'Pembayaran diverifikasi',
      `Pembayaran iuran ${fee.periode} diverifikasi`,
      transaction
    );
  });

const reject = async (id, { alasan }) => {
  let buktiLama;
  const data = await ubahPembayaran(id, async (payment, fee, transaction) => {
    if (payment.status !== 'MENUNGGU_VERIFIKASI') throw AppError.conflict(MSG_BUKAN_MENUNGGU);
    buktiLama = payment.bukti_path;
    await payment.update(
      { status: 'BELUM_BAYAR', alasan_tolak: alasan.trim(), bukti_path: null },
      { transaction }
    );
    await beriTahuAnggota(
      payment,
      'Bukti pembayaran ditolak',
      `Bukti pembayaran ${fee.periode} ditolak: ${alasan.trim()}`,
      transaction
    );
  });
  await hapusFileBukti(buktiLama);
  return data;
};

// Bukti yang terlanjur diunggah dibiarkan
const cash = (id, verifierId) =>
  ubahPembayaran(id, async (payment, fee, transaction) => {
    if (payment.status === 'LUNAS') throw AppError.conflict('Pembayaran sudah lunas');
    await payment.update(lunas('TUNAI', verifierId), { transaction });
    await beriTahuAnggota(
      payment,
      'Pembayaran tunai tercatat',
      `Pembayaran tunai iuran ${fee.periode} tercatat`,
      transaction
    );
  });

const revert = (id, { alasan }) =>
  ubahPembayaran(id, async (payment, fee, transaction) => {
    if (payment.status !== 'LUNAS') throw AppError.conflict('Pembayaran belum lunas');
    await payment.update(
      {
        status: 'BELUM_BAYAR',
        metode: null,
        verified_by: null,
        tanggal: null,
        alasan_tolak: alasan.trim(),
      },
      { transaction }
    );
  });

// ---------- anggota ----------

const isTerlambat = (payment, fee, hariIni) =>
  payment.status !== 'LUNAS' && fee.jatuh_tempo < hariIni;

// Ringkasan selalu untuk semua tagihan milik user, tidak mengikuti filter
const getMine = async (userId, query) => {
  const semua = await FeePayment.findAll({
    where: { user_id: userId },
    include: [{ model: Fee, required: true }],
    order: [[Fee, 'jatuh_tempo', 'DESC'], ['id', 'DESC']],
  });
  const jumlahkan = (rows) => rows.reduce((total, row) => total + row.Fee.nominal, 0);
  const sudahLunas = semua.filter((row) => row.status === 'LUNAS');

  const cari = isEmpty(query.q) ? '' : query.q.trim().toLowerCase();
  const hariIni = sekarangWib().tanggal;
  return {
    items: semua
      .filter((row) => isEmpty(query.status) || row.status === query.status)
      .filter((row) => row.Fee.periode.toLowerCase().includes(cari))
      .map((row) => ({
        ...toStatusBayar(row),
        fee_id: row.fee_id,
        periode: row.Fee.periode,
        nominal: row.Fee.nominal,
        jatuh_tempo: row.Fee.jatuh_tempo,
        terlambat: isTerlambat(row, row.Fee, hariIni),
      })),
    ringkasan: {
      total_tagihan: jumlahkan(semua),
      total_terbayar: jumlahkan(sudahLunas),
      belum_lunas: semua.length - sudahLunas.length,
    },
  };
};

const cekUnggah = (payment, userId) => {
  if (payment.user_id !== userId) throw AppError.forbidden('Akses ditolak');
  if (payment.status === 'LUNAS') throw AppError.conflict('Pembayaran sudah lunas');
};

const assertBolehUnggah = async (id, userId) => cekUnggah(await findPayment(id), userId);

const uploadProof = async (id, userId, file) => {
  const buktiBaru = toBuktiPath(file.filename);

  let buktiLama;
  let data;
  try {
    data = await ubahPembayaran(id, async (payment, fee, transaction) => {
      cekUnggah(payment, userId); // status bisa berubah selama file diunggah
      buktiLama = payment.bukti_path;
      await payment.update(
        { status: 'MENUNGGU_VERIFIKASI', bukti_path: buktiBaru, alasan_tolak: null },
        { transaction }
      );
      const { nama } = await User.findByPk(userId, { attributes: ['nama'], transaction });
      await kirimKePengurusAktif(
        'Bukti iuran baru',
        `${nama} mengunggah bukti iuran ${fee.periode}`,
        TIPE_NOTIFIKASI,
        transaction
      );
    });
  } catch (err) {
    await hapusFileBukti(buktiBaru); // gagal disimpan: file yang baru jangan jadi yatim
    throw err;
  }

  await hapusFileBukti(buktiLama);
  return data;
};

const getNamaFileBukti = async (id, user) => {
  const payment = await findPayment(id);
  if (user.role !== 'PENGURUS' && payment.user_id !== user.id) {
    throw AppError.forbidden('Akses ditolak');
  }
  const nama = namaFileBukti(payment.bukti_path);
  if (!nama) throw AppError.notFound(MSG_TANPA_BUKTI);
  return nama;
};

// ---------- rekap ----------

const persen = (bagian, total) => (total > 0 ? Math.round((bagian / total) * 1000) / 10 : 0);

const recap = async (query) => {
  const rentang = filterTanggal(query);
  const fees = await Fee.findAll({
    where: rentang ? { jatuh_tempo: rentang } : {},
    order: URUT_TERBARU,
  });
  const hariIni = sekarangWib().tanggal;
  const lewat = new Map(
    fees.filter((fee) => fee.jatuh_tempo < hariIni).map((fee) => [fee.id, fee])
  );

  const [perPeriode, tunggakan] = await Promise.all([
    denganRingkasan(fees),
    FeePayment.findAll({
      where: { fee_id: [...lewat.keys()], status: { [Op.ne]: 'LUNAS' } },
      include: [{ model: User, as: 'anggota', attributes: ORANG_FIELDS }],
    }),
  ]);

  const penunggak = new Map();
  // Diurutkan dari tagihan paling lama, supaya `periode` tiap penunggak kronologis
  tunggakan
    .map((payment) => ({ payment, fee: lewat.get(payment.fee_id) }))
    .sort((a, b) => a.fee.jatuh_tempo.localeCompare(b.fee.jatuh_tempo) || a.fee.id - b.fee.id)
    .forEach(({ payment, fee }) => {
      const data = penunggak.get(payment.user_id) || {
        anggota: toOrang(payment.anggota),
        jumlah_tagihan_tertunggak: 0,
        total_rupiah: 0,
        periode: [],
      };
      data.jumlah_tagihan_tertunggak += 1;
      data.total_rupiah += fee.nominal;
      data.periode.push(fee.periode);
      penunggak.set(payment.user_id, data);
    });
  const daftarPenunggak = [...penunggak.values()].sort(
    (a, b) => b.total_rupiah - a.total_rupiah || a.anggota.nama.localeCompare(b.anggota.nama)
  );

  const jumlahkan = (rows, ambil) => rows.reduce((total, row) => total + ambil(row), 0);
  const totalTagihan = jumlahkan(perPeriode, (row) => row.ringkasan.total_tagihan);
  const totalTerbayar = jumlahkan(perPeriode, (row) => row.ringkasan.total_terbayar);
  return {
    total_tagihan: totalTagihan,
    total_terbayar: totalTerbayar,
    // Hanya yang sudah lewat jatuh tempo, jadi sama dengan jumlah total_rupiah penunggak
    total_tunggakan: jumlahkan(daftarPenunggak, (row) => row.total_rupiah),
    persentase_terbayar: persen(totalTerbayar, totalTagihan),
    menunggu_verifikasi: jumlahkan(perPeriode, (row) => row.ringkasan.menunggu),
    per_periode: perPeriode,
    penunggak: daftarPenunggak,
  };
};

// Satu baris per anggota per tagihan, urut jatuh tempo lalu nama
const listPembayaran = async (query) => {
  const rentang = filterTanggal(query);
  const rows = await FeePayment.findAll({
    include: [
      ...INCLUDE_ORANG,
      { model: Fee, required: true, where: rentang ? { jatuh_tempo: rentang } : {} },
    ],
    order: [
      [Fee, 'jatuh_tempo', 'ASC'],
      [Fee, 'id', 'ASC'],
      [{ model: User, as: 'anggota' }, 'nama', 'ASC'],
      ['id', 'ASC'],
    ],
  });
  return rows.map((row) => ({ ...toPembayaran(row), tagihan: toTagihan(row.Fee) }));
};

module.exports = {
  MSG_TANPA_BUKTI,
  list,
  getById,
  create,
  update,
  remove,
  sync,
  verify,
  reject,
  cash,
  revert,
  getMine,
  assertBolehUnggah,
  uploadProof,
  getNamaFileBukti,
  recap,
  listPembayaran,
};
