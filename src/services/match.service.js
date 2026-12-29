const { isDeepStrictEqual } = require('util');
const { fn, col } = require('sequelize');
const { sequelize, Match, MatchRoster, PlayerStat, User } = require('../models');
const AppError = require('../utils/AppError');
const { KUARTER, MAKS_ROSTER, MIN_ROSTER_SKOR } = require('../constants/match');
const { kirimKeUser, kirimKeSemuaAnggotaAktif } = require('./notification.service');
const {
  MAX_ID,
  isEmpty,
  mengandung,
  filterTanggal,
  mulaiSekarang,
  buatHalaman,
  findByIdOrFail,
} = require('../utils/query');
const { formatTanggal, formatJam } = require('../utils/tanggal');
const { toFotoUrl } = require('../utils/user');

const TIPE_NOTIFIKASI = 'PERTANDINGAN';
const MAKS_JUDUL = 100; // notifications.judul VARCHAR(100)

const EDITABLE_FIELDS = ['lawan', 'tanggal', 'jam', 'lokasi', 'jenis'];
const PEMAIN_FIELDS = ['id', 'nama', 'nim', 'posisi', 'nomor_punggung', 'foto_path'];

// Field lain di body (status, skor, hasil, ...) diabaikan
const pickEditable = (input) =>
  Object.fromEntries(
    EDITABLE_FIELDS.filter((field) => input[field] !== undefined).map((field) => [
      field,
      input[field].trim(),
    ])
  );

const teksPertandingan = (m) =>
  `${formatTanggal(m.tanggal)}, pukul ${formatJam(m.jam)} di ${m.lokasi}`;

const potong = (teks, maks) => (teks.length <= maks ? teks : `${teks.slice(0, maks - 1)}…`);

const kirimKeSemua = (judul, isi, transaction) =>
  kirimKeSemuaAnggotaAktif(potong(judul, MAKS_JUDUL), isi, TIPE_NOTIFIKASI, transaction);

// ---------- response ----------

const toResponse = (match, jumlahRoster, punyaStatistik) => ({
  ...match.get({ plain: true }),
  jam: formatJam(match.jam),
  // JSONB tidak menyimpan urutan key
  skor_kuarter:
    match.skor_kuarter && match.skor_kuarter.map(({ babak, tim, lawan }) => ({ babak, tim, lawan })),
  jumlah_roster: jumlahRoster,
  punyaStatistik,
});

const idBerstatistik = async (matchId, transaction) =>
  new Set(
    (
      await PlayerStat.findAll({
        where: { match_id: matchId },
        attributes: ['user_id'],
        transaction,
      })
    ).map((row) => row.user_id)
  );

const toDetail = async (match, transaction) => {
  const pemain = await match.getRoster({
    attributes: PEMAIN_FIELDS,
    joinTableAttributes: [],
    order: [['nama', 'ASC'], ['id', 'ASC']],
    transaction,
  });
  const berstatistik = await idBerstatistik(match.id, transaction);
  return {
    ...toResponse(match, pemain.length, berstatistik.size > 0),
    roster: pemain.map(({ id, nama, nim, posisi, nomor_punggung, foto_path }) => ({
      id,
      nama,
      nim,
      posisi,
      nomor_punggung,
      foto_url: toFotoUrl(foto_path),
      punyaStatistik: berstatistik.has(id),
    })),
  };
};

// ---------- pencarian ----------

const findMatch = (id, options) =>
  findByIdOrFail(Match, id, 'Pertandingan tidak ditemukan', options);

// Semua perubahan mengunci baris pertandingan. Insert roster/statistik (FK ke baris ini) ikut
// menunggu, jadi pemeriksaan roster dan statistik tetap benar sampai transaksi selesai.
const lockMatch = (id, transaction) =>
  findMatch(id, { transaction, lock: transaction.LOCK.UPDATE });

const assertTidakBatal = (match) => {
  if (match.status === 'DIBATALKAN') throw AppError.conflict('Pertandingan sudah dibatalkan');
};

// Map(match_id -> jumlah baris)
const hitungPerMatch = async (model, matchIds) => {
  const rows = await model.findAll({
    where: { match_id: matchIds },
    attributes: ['match_id', [fn('COUNT', col('user_id')), 'jumlah']],
    group: ['match_id'],
    raw: true,
  });
  return new Map(rows.map((row) => [row.match_id, Number(row.jumlah)]));
};

const hitungRekor = async (where) => {
  const rows = await Match.findAll({
    where: { ...where, status: 'SELESAI' },
    attributes: ['hasil', [fn('COUNT', col('id')), 'jumlah']],
    group: ['hasil'],
    raw: true,
  });
  const jumlah = Object.fromEntries(rows.map((row) => [row.hasil, Number(row.jumlah)]));
  const menang = jumlah.MENANG || 0;
  const kalah = jumlah.KALAH || 0;
  return { menang, kalah, total_selesai: menang + kalah };
};

const list = async (query) => {
  // Rekor hanya mengikuti jenis dan tanggal, supaya tidak berubah saat mencari nama lawan
  // atau menyaring status/hasil
  const whereRekor = {};
  const tanggal = filterTanggal(query);
  if (tanggal) whereRekor.tanggal = tanggal;
  if (!isEmpty(query.jenis)) whereRekor.jenis = query.jenis;

  const where = { ...whereRekor };
  if (!isEmpty(query.q)) where.lawan = mengandung(query.q);
  if (!isEmpty(query.status)) where.status = query.status;
  if (!isEmpty(query.hasil)) where.hasil = query.hasil;

  const { options, pagination } = buatHalaman(query);
  const [{ rows, count }, rekor] = await Promise.all([
    Match.findAndCountAll({
      where,
      order: [['tanggal', 'DESC'], ['jam', 'DESC'], ['id', 'DESC']],
      ...options,
    }),
    hitungRekor(whereRekor),
  ]);

  const ids = rows.map((row) => row.id);
  const [roster, statistik] = ids.length
    ? await Promise.all([hitungPerMatch(MatchRoster, ids), hitungPerMatch(PlayerStat, ids)])
    : [new Map(), new Map()];
  return {
    items: rows.map((row) => toResponse(row, roster.get(row.id) || 0, statistik.has(row.id))),
    pagination: pagination(count),
    rekor,
  };
};

// Pertandingan TERJADWAL terdekat yang belum mulai, atau null
const berikutnya = async () => {
  const match = await Match.findOne({
    where: { status: 'TERJADWAL', ...mulaiSekarang('jam') },
    order: [['tanggal', 'ASC'], ['jam', 'ASC'], ['id', 'ASC']],
  });
  if (!match) return null;
  const { id, lawan, tanggal, jam, lokasi, jenis } = match;
  return {
    id,
    lawan,
    tanggal,
    jam: formatJam(jam),
    lokasi,
    jenis,
    jumlah_roster: await MatchRoster.count({ where: { match_id: id } }),
  };
};

const adaDiRoster = async (matchId, userId) =>
  (await MatchRoster.count({ where: { match_id: matchId, user_id: userId } })) > 0;

const getById = async (id) => toDetail(await findMatch(id));

// ---------- perubahan ----------

const create = (input) =>
  sequelize.transaction(async (transaction) => {
    const match = await Match.create(pickEditable(input), { transaction });
    await kirimKeSemua(
      `Pertandingan vs ${match.lawan}`,
      `Pertandingan ${match.jenis.toLowerCase()} vs ${match.lawan}: ${teksPertandingan(match)}.`,
      transaction
    );
    // Muat ulang supaya kolom yang belum diisi muncul sebagai null
    await match.reload({ transaction });
    return toDetail(match, transaction);
  });

const update = (id, input) =>
  sequelize.transaction(async (transaction) => {
    const match = await lockMatch(id, transaction);
    assertTidakBatal(match);

    const teks = () => `vs ${match.lawan}, ${teksPertandingan(match)}`;
    const [sebelum, jenisLama] = [teks(), match.jenis];
    await match.update(pickEditable(input), { transaction });
    const sesudah = teks();

    // Koreksi data pertandingan yang sudah selesai, atau tanpa perubahan, tidak perlu diberitahukan
    if (match.status === 'TERJADWAL' && (sebelum !== sesudah || jenisLama !== match.jenis)) {
      await kirimKeSemua(
        'Pertandingan diubah',
        sebelum === sesudah
          ? `Jenis pertandingan ${sesudah}, diubah menjadi ${match.jenis.toLowerCase()}.`
          : `Pertandingan ${sebelum}, diubah menjadi ${sesudah}.`,
        transaction
      );
    }
    return toDetail(match, transaction);
  });

const setRoster = (id, userIds) =>
  sequelize.transaction(async (transaction) => {
    const diminta = [...new Set(userIds)];
    if (diminta.length > MAKS_ROSTER) {
      throw AppError.badRequest(`Roster maksimal ${MAKS_ROSTER} pemain`);
    }

    const match = await lockMatch(id, transaction);
    assertTidakBatal(match);

    const berstatistik = await idBerstatistik(match.id, transaction);
    const users = await User.findAll({
      where: { id: [...diminta.filter((userId) => userId <= MAX_ID), ...berstatistik] },
      attributes: ['id', 'nama', 'status'],
      order: [['nama', 'ASC']],
      transaction,
    });

    // Pemain yang sudah punya statistik tetap boleh ada walau akunnya kini nonaktif. Mereka
    // tidak bisa dikeluarkan, jadi tanpa pengecualian ini roster tidak bisa diubah lagi.
    const boleh = new Set(
      users.filter((u) => u.status === 'AKTIF' || berstatistik.has(u.id)).map((u) => u.id)
    );
    const tidakValid = diminta.filter((userId) => !boleh.has(userId));
    if (tidakValid.length > 0) {
      throw AppError.badRequest(
        `Pemain berikut tidak ditemukan atau tidak aktif: ${tidakValid.join(', ')}`,
        { id_tidak_valid: tidakValid }
      );
    }

    const terkunci = users.filter((u) => berstatistik.has(u.id) && !diminta.includes(u.id));
    if (terkunci.length > 0) {
      throw AppError.conflict(
        `Pemain berikut sudah punya statistik: ${terkunci.map((u) => u.nama).join(', ')}`
      );
    }

    const lama = (
      await MatchRoster.findAll({ where: { match_id: match.id }, transaction })
    ).map((row) => row.user_id);
    const baru = diminta.filter((userId) => !lama.includes(userId));
    const keluar = lama.filter((userId) => !diminta.includes(userId));

    if (keluar.length > 0) {
      await MatchRoster.destroy({ where: { match_id: match.id, user_id: keluar }, transaction });
    }
    if (baru.length > 0) {
      await MatchRoster.bulkCreate(
        baru.map((userId) => ({ match_id: match.id, user_id: userId })),
        { transaction }
      );
    }
    await kirimKeUser(
      baru,
      'Roster pertandingan',
      `Kamu masuk roster vs ${match.lawan}: ${teksPertandingan(match)}.`,
      TIPE_NOTIFIKASI,
      transaction
    );
    return toDetail(match, transaction);
  });

// Menjumlahkan skor dan memastikan setiap OT memang diperlukan (skor sebelumnya seri)
const hitungSkor = (skorKuarter) => {
  let tim = 0;
  let lawan = 0;
  skorKuarter.forEach((babak, i) => {
    if (i >= KUARTER.length && tim !== lawan) {
      throw AppError.badRequest(
        `${babak.babak} hanya boleh diisi jika skor setelah ${skorKuarter[i - 1].babak} seri`
      );
    }
    tim += babak.tim;
    lawan += babak.lawan;
  });
  if (tim === lawan) {
    throw AppError.badRequest('Skor akhir tidak boleh seri, tambahkan babak OT');
  }
  return { skor_tim: tim, skor_lawan: lawan, hasil: tim > lawan ? 'MENANG' : 'KALAH' };
};

const setScore = (id, input) =>
  sequelize.transaction(async (transaction) => {
    const skorKuarter = input.map(({ babak, tim, lawan }) => ({ babak, tim, lawan }));
    const skor = hitungSkor(skorKuarter);

    const match = await lockMatch(id, transaction);
    assertTidakBatal(match);
    const jumlahRoster = await MatchRoster.count({ where: { match_id: match.id }, transaction });
    if (jumlahRoster < MIN_ROSTER_SKOR) {
      throw AppError.conflict(
        `Lengkapi roster minimal ${MIN_ROSTER_SKOR} pemain sebelum mengisi skor`
      );
    }

    // Menyimpan skor yang sama persis tidak mengirim notifikasi lagi
    if (!isDeepStrictEqual(match.skor_kuarter, skorKuarter)) {
      await match.update(
        { ...skor, skor_kuarter: skorKuarter, status: 'SELESAI' },
        { transaction }
      );
      await kirimKeSemua(
        'Hasil pertandingan',
        `Hasil vs ${match.lawan}: ${skor.hasil} ${skor.skor_tim}–${skor.skor_lawan}`,
        transaction
      );
    }
    return toDetail(match, transaction);
  });

const cancel = (id, { alasan }) =>
  sequelize.transaction(async (transaction) => {
    const match = await lockMatch(id, transaction);
    assertTidakBatal(match);
    if (match.status === 'SELESAI') {
      throw AppError.conflict('Pertandingan yang sudah selesai tidak bisa dibatalkan');
    }

    await match.update({ status: 'DIBATALKAN' }, { transaction });
    const isi = `Pertandingan vs ${match.lawan}, ${teksPertandingan(match)}, dibatalkan.`;
    await kirimKeSemua(
      'Pertandingan dibatalkan',
      isEmpty(alasan) ? isi : `${isi} Alasan: ${alasan.trim()}`,
      transaction
    );
    return toDetail(match, transaction);
  });

const remove = (id) =>
  sequelize.transaction(async (transaction) => {
    const match = await lockMatch(id, transaction);
    if ((await PlayerStat.count({ where: { match_id: match.id }, transaction })) > 0) {
      throw AppError.conflict('Pertandingan yang sudah punya statistik tidak bisa dihapus');
    }
    await match.destroy({ transaction }); // roster ikut terhapus (CASCADE)
    if (match.status === 'TERJADWAL') {
      await kirimKeSemua(
        'Pertandingan dihapus',
        `Pertandingan vs ${match.lawan}, ${teksPertandingan(match)}, dihapus dari jadwal.`,
        transaction
      );
    }
  });

module.exports = {
  list,
  hitungRekor,
  berikutnya,
  adaDiRoster,
  getById,
  create,
  update,
  setRoster,
  setScore,
  cancel,
  remove,
  // dipakai modul statistik
  findMatch,
  lockMatch,
};
