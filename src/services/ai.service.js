const { Op } = require('sequelize');
const { sequelize, AiAnalysis, Match, PlayerStat, User } = require('../models');
const AppError = require('../utils/AppError');
const {
  MAKS_PERTANDINGAN,
  MIN_PERTANDINGAN,
  JUMLAH_STARTER,
  BATAS_KUOTA,
  LABEL,
} = require('../constants/ai');
const { AiError, chatJson } = require('./ai/aiClient');
const { kodeKeNama } = require('./ai/anonymizer');
const { buatPrompt, buatPesanKoreksi } = require('./ai/prompts');
const {
  ringkasPemain,
  ringkasTim,
  ringkasStarting5,
  hitungHash,
} = require('./ai/ringkas');
const { validasiHasil } = require('./ai/schemas');
const { persentaseKehadiran } = require('./attendance.service');
const { findMatch } = require('./match.service');
const { kirimKeUser } = require('./notification.service');
const { isEmpty, buatHalaman, findByIdOrFail } = require('../utils/query');
const { sekarangWib, waktuWib, tambahHari } = require('../utils/tanggal');
const { toFotoUrl } = require('../utils/user');

const TIPE_NOTIFIKASI = 'PENGINGAT';
const JUDUL_NOTIFIKASI = {
  EVALUASI: 'Evaluasi AI baru tersedia',
  LATIHAN: 'Program latihan AI baru tersedia',
};
const MSG_DATA_KURANG = 'Data statistik belum cukup untuk dianalisis';

const PEMAIN_FIELDS = ['id', 'nama', 'nomor_punggung', 'posisi', 'foto_path'];
// Kolom yang boleh dibaca untuk menyusun prompt; identitas tidak ikut diambil dari database
const PROFIL_FIELDS = ['id', 'posisi', 'tinggi_cm', 'angkatan'];
const MATCH_SELESAI = {
  model: Match,
  attributes: ['tanggal', 'jenis'],
  where: { status: 'SELESAI' },
  required: true,
};
const TERBARU_DULU = [[Match, 'tanggal', 'DESC'], [Match, 'jam', 'DESC'], ['id', 'DESC']];

const isPengurus = (user) => user.role === 'PENGURUS';

// ---------- response ----------

const toPemain = ({ id, nama, nomor_punggung, posisi, foto_path }) => ({
  id,
  nama,
  nomor_punggung,
  posisi,
  foto_url: toFotoUrl(foto_path),
});

// Mengganti kode dengan nama di semua teks, sedalam apa pun letaknya
const teksKeNama = (nilai, namaPerKode) => {
  if (typeof nilai === 'string') return kodeKeNama(nilai, namaPerKode);
  if (Array.isArray(nilai)) return nilai.map((item) => teksKeNama(item, namaPerKode));
  if (nilai === null || typeof nilai !== 'object') return nilai;
  return Object.fromEntries(
    Object.entries(nilai).map(([key, item]) => [key, teksKeNama(item, namaPerKode)])
  );
};

const petakanHasil = (row, perId) => {
  const pemetaan = row.input_ringkas._pemain || {};
  const pemain = (kode) => perId.get(pemetaan[kode]);
  const namaPerKode = Object.fromEntries(
    Object.keys(pemetaan)
      .filter(pemain)
      .map((kode) => [kode, pemain(kode).nama])
  );

  if (row.tipe !== 'STARTING5') return teksKeNama(row.hasil, namaPerKode);
  return {
    lineup: row.hasil.lineup.map(({ pemain: kode, posisi, alasan }) => ({
      kode,
      pemain: pemain(kode) ? toPemain(pemain(kode)) : null,
      posisi,
      alasan: kodeKeNama(alasan, namaPerKode),
    })),
    catatan: kodeKeNama(row.hasil.catatan, namaPerKode),
  };
};

// Yang tersimpan tetap versi berkode; nama dan foto diambil saat dibaca, jadi selalu terbaru
const toResponse = async (rows) => {
  const userIds = rows.flatMap((row) => [
    row.target_user_id,
    ...Object.values(row.input_ringkas._pemain || {}),
  ]);
  const matchIds = rows.map((row) => row.match_id).filter(Boolean);
  const [users, matches] = await Promise.all([
    User.findAll({
      where: { id: [...new Set(userIds.filter(Boolean))] },
      attributes: PEMAIN_FIELDS,
    }),
    Match.findAll({
      where: { id: [...new Set(matchIds)] },
      attributes: ['id', 'lawan', 'tanggal', 'jenis', 'status'],
    }),
  ]);
  const perId = new Map(users.map((user) => [user.id, user]));
  const matchPerId = new Map(matches.map((match) => [match.id, match.get({ plain: true })]));

  return rows.map((row) => ({
    id: row.id,
    tipe: row.tipe,
    scope: row.input_ringkas.scope,
    target: perId.has(row.target_user_id) ? toPemain(perId.get(row.target_user_id)) : null,
    match: matchPerId.get(row.match_id) || null,
    hasil: petakanHasil(row, perId),
    dibuat_pada: row.created_at,
    label: LABEL,
  }));
};

// ---------- kuota ----------

const getQuota = async (userId) => {
  const { tanggal } = sekarangWib();
  const terpakai = await AiAnalysis.count({
    where: { created_by: userId, created_at: { [Op.gte]: waktuWib(tanggal, '00:00') } },
  });
  return {
    terpakai,
    batas: BATAS_KUOTA,
    sisa: Math.max(0, BATAS_KUOTA - terpakai),
    reset_pada: waktuWib(tambahHari(tanggal, 1), '00:00'),
  };
};

const denganKuota = async (row, userId, dariCache) => {
  const [[data], { terpakai, batas }] = await Promise.all([toResponse([row]), getQuota(userId)]);
  return { ...data, dariCache, kuota: { terpakai, batas } };
};

// ---------- analisis ----------

// Analisis seorang user dikerjakan bergantian: kuota tidak bisa terlewati oleh permintaan
// bersamaan, dan tombol yang ditekan dua kali mendapat hasil cache, bukan dua panggilan AI.
// Antrean ada di memori proses, sama seperti rate limit (server hanya satu instance).
const antrean = new Map();
const bergantian = (userId, kerjakan) => {
  const giliran = (antrean.get(userId) || Promise.resolve()).then(kerjakan);
  const selesai = giliran
    .catch(() => {})
    .then(() => {
      if (antrean.get(userId) === selesai) antrean.delete(userId);
    });
  antrean.set(userId, selesai);
  return giliran;
};

const cariTerakhir = ({ tipe, targetUserId, matchId, input }, hash) =>
  AiAnalysis.findOne({
    where: {
      tipe,
      target_user_id: targetUserId,
      match_id: matchId,
      input_ringkas: { scope: input.scope, ...(hash ? { _hash: hash } : {}) },
    },
    order: [['created_at', 'DESC'], ['id', 'DESC']],
  });

// Jawaban yang tidak lolos skema dikirim ulang sekali bersama kesalahannya
const mintaHasil = async ({ tipe, input, mock }) => {
  const kodeKandidat = Object.keys(input._pemain);
  const prompt = { tipe, ...buatPrompt(tipe, input), kodeKandidat, mock };

  let tambahan;
  for (let percobaan = 1; percobaan <= 2; percobaan += 1) {
    let kesalahan;
    try {
      const json = await chatJson({ ...prompt, tambahan });
      const validasi = validasiHasil(tipe, json, kodeKandidat);
      if (validasi.hasil) return validasi.hasil;
      kesalahan = validasi.kesalahan;
    } catch (err) {
      if (!(err instanceof AiError) || err.jenis !== 'TIDAK_VALID') throw err;
      kesalahan = `- ${err.message}`;
    }
    console.warn(`[AI] ${tipe} percobaan ${percobaan}: jawaban tidak sesuai skema`);
    tambahan = buatPesanKoreksi(kesalahan);
  }
  throw new AppError('Respons AI tidak valid, coba lagi', 502);
};

const simpan = ({ tipe, targetUserId, matchId, input }, hasil, user) =>
  sequelize.transaction(async (transaction) => {
    const row = await AiAnalysis.create(
      {
        tipe,
        target_user_id: targetUserId,
        match_id: matchId,
        input_ringkas: input,
        hasil,
        created_by: user.id,
      },
      { transaction }
    );
    if (targetUserId && targetUserId !== user.id) {
      await kirimKeUser(
        [targetUserId],
        JUDUL_NOTIFIKASI[tipe],
        `${JUDUL_NOTIFIKASI[tipe]}. Buka menu Analisis AI untuk melihatnya.`,
        TIPE_NOTIFIKASI,
        transaction
      );
    }
    return row;
  });

// susun(): memeriksa syarat dan mengembalikan { tipe, targetUserId, matchId, input }
const analisis = (user, { force, mock }, susun) =>
  bergantian(user.id, async () => {
    const permintaan = await susun();
    const hash = hitungHash(permintaan.input);
    permintaan.input._hash = hash;

    if (force !== true) {
      const cache = await cariTerakhir(permintaan, hash);
      if (cache) return denganKuota(cache, user.id, true);
    }

    const { terpakai, batas, reset_pada } = await getQuota(user.id);
    if (terpakai >= batas) {
      throw new AppError(`Batas ${batas} analisis AI per hari sudah tercapai`, 429, {
        terpakai,
        batas,
        reset_pada,
      });
    }

    let hasil;
    try {
      hasil = await mintaHasil({ ...permintaan, mock });
    } catch (err) {
      if (!(err instanceof AiError)) throw err;
      // Detailnya sudah dicatat aiClient, client hanya menerima pesan umum
      if (err.jenis === 'KONFIGURASI') throw new AppError('Konfigurasi layanan AI bermasalah', 500);
      const terakhir = await cariTerakhir(permintaan);
      throw new AppError('Layanan AI sedang sibuk, coba lagi beberapa saat', 503, {
        terakhir: terakhir && (await toResponse([terakhir]))[0],
      });
    }
    return denganKuota(await simpan(permintaan, hasil, user), user.id, false);
  });

// ---------- data input ----------

// Pengurus boleh memilih siapa saja; Anggota hanya dirinya. Kosong = diri sendiri.
const tentukanTarget = (user, userId) => {
  const target = isEmpty(userId) ? user.id : Number(userId);
  if (!isPengurus(user) && target !== user.id) throw AppError.forbidden('Akses ditolak');
  return target;
};

const inputPemain = async (userId) => {
  const user = await findByIdOrFail(User, userId, 'Pemain tidak ditemukan', {
    attributes: PROFIL_FIELDS,
  });
  const rows = await PlayerStat.findAll({
    where: { user_id: user.id },
    include: [MATCH_SELESAI],
    order: TERBARU_DULU,
    limit: MAKS_PERTANDINGAN,
  });
  if (rows.length < MIN_PERTANDINGAN) throw new AppError(MSG_DATA_KURANG, 422);

  const [rowsTim, kehadiran] = await Promise.all([
    PlayerStat.findAll({ where: { match_id: rows.map((row) => row.match_id) } }),
    persentaseKehadiran([user.id]),
  ]);
  return ringkasPemain({ user, rows, rowsTim, kehadiran: kehadiran.get(user.id) });
};

const inputTim = async () => {
  const matches = await Match.findAll({
    where: {
      status: 'SELESAI',
      id: { [Op.in]: sequelize.literal('(SELECT match_id FROM player_stats)') },
    },
    order: [['tanggal', 'DESC'], ['jam', 'DESC'], ['id', 'DESC']],
    limit: MAKS_PERTANDINGAN,
  });
  if (matches.length < MIN_PERTANDINGAN) throw new AppError(MSG_DATA_KURANG, 422);

  const [rows, anggota] = await Promise.all([
    PlayerStat.findAll({
      where: { match_id: matches.map((match) => match.id) },
      include: [{ model: User, attributes: ['posisi'], required: true }],
      order: [['id', 'ASC']],
    }),
    User.findAll({ where: { status: 'AKTIF' }, attributes: ['id'] }),
  ]);
  const persentase = [...(await persentaseKehadiran(anggota.map((user) => user.id))).values()];
  const adaSesi = persentase.length > 0 && persentase[0] !== null;
  const rataRata = persentase.reduce((total, nilai) => total + nilai, 0) / persentase.length;
  return ringkasTim({
    matches,
    rows,
    kehadiran: adaSesi ? Math.round(rataRata * 10) / 10 : null,
  });
};

const inputStarting5 = async (matchId) => {
  const match = await findMatch(matchId);
  if (match.status !== 'TERJADWAL') {
    throw AppError.conflict(
      'Starting five hanya bisa disarankan untuk pertandingan yang masih terjadwal'
    );
  }
  const users = await match.getRoster({
    where: { status: 'AKTIF' },
    attributes: PROFIL_FIELDS,
    joinTableAttributes: [],
  });
  if (users.length < JUMLAH_STARTER) {
    throw AppError.conflict(
      `Lengkapi roster minimal ${JUMLAH_STARTER} pemain aktif sebelum meminta starting five`
    );
  }

  const userIds = users.map((user) => user.id);
  const [rows, kehadiran] = await Promise.all([
    PlayerStat.findAll({
      where: { user_id: userIds },
      include: [MATCH_SELESAI],
      order: TERBARU_DULU,
    }),
    persentaseKehadiran(userIds),
  ]);
  const statPerUser = new Map(
    userIds.map((id) => [
      id,
      rows.filter((row) => row.user_id === id).slice(0, MAKS_PERTANDINGAN),
    ])
  );
  return { match, input: ringkasStarting5({ match, users, statPerUser, kehadiran }) };
};

// ---------- endpoint ----------

const analisisPemain = (user, tipe, body) => {
  const targetUserId = tentukanTarget(user, body.user_id);
  return analisis(user, body, async () => ({
    tipe,
    targetUserId,
    matchId: null,
    input: await inputPemain(targetUserId),
  }));
};

const evaluation = (user, body) => analisisPemain(user, 'EVALUASI', body);

const training = (user, body) => {
  if (body.scope === 'pemain') return analisisPemain(user, 'LATIHAN', body);
  if (!isPengurus(user)) throw AppError.forbidden('Akses ditolak');
  return analisis(user, body, async () => ({
    tipe: 'LATIHAN',
    targetUserId: null,
    matchId: null,
    input: await inputTim(),
  }));
};

const startingFive = (user, body) =>
  analisis(user, body, async () => {
    const { match, input } = await inputStarting5(body.match_id);
    return { tipe: 'STARTING5', targetUserId: null, matchId: match.id, input };
  });

const list = async (user, query) => {
  const where = {};
  if (!isEmpty(query.tipe)) where.tipe = query.tipe;
  if (!isEmpty(query.match_id)) where.match_id = Number(query.match_id);
  if (!isEmpty(query.user_id)) where.target_user_id = tentukanTarget(user, query.user_id);
  else if (!isPengurus(user)) where.target_user_id = user.id;

  const { options, pagination } = buatHalaman(query);
  const { rows, count } = await AiAnalysis.findAndCountAll({
    where,
    order: [['created_at', 'DESC'], ['id', 'DESC']],
    ...options,
  });
  return { items: await toResponse(rows), pagination: pagination(count) };
};

const getById = async (user, id) => {
  const row = await findByIdOrFail(AiAnalysis, id, 'Analisis tidak ditemukan');
  if (!isPengurus(user) && row.target_user_id !== user.id) {
    throw AppError.forbidden('Akses ditolak');
  }
  return (await toResponse([row]))[0];
};

module.exports = { evaluation, training, startingFive, list, getById, getQuota };
