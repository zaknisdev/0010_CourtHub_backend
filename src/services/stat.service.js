const { Op, fn, col } = require('sequelize');
const { sequelize, Match, MatchRoster, PlayerStat, User } = require('../models');
const AppError = require('../utils/AppError');
const { findMatch, lockMatch } = require('./match.service');
const {
  STAT_COLUMNS,
  hitungPoin,
  hitungReb,
  hitungEff,
  rangkum,
  rangkumTotal,
  beriRank,
} = require('./statCalc');
const { INPUT_FIELDS, assertStat } = require('../validators/stat.validators');
const { isEmpty, mengandung, buatHalaman, findByIdOrFail } = require('../utils/query');
const { toFotoUrl } = require('../utils/user');

const DEFAULT_TREN = 10;
const DEFAULT_LEADERBOARD = 10;
const MAKS_LEADERBOARD = 100;
// Persentase dari sedikit tembakan tidak masuk leaderboard, mis. 100% dari 1 tembakan
const MIN_ATTEMPT = 5;
const ATTEMPT = { fg_pct: 'fga', tp_pct: 'tpa', ft_pct: 'fta' };

const PEMAIN_FIELDS = ['id', 'nama', 'nim', 'posisi', 'nomor_punggung', 'foto_path'];
const TERBARU_DULU = [[Match, 'tanggal', 'DESC'], [Match, 'jam', 'DESC']];

const isPengurus = (user) => user.role === 'PENGURUS';

// ---------- response ----------

const toPemain = ({ id, nama, nim, posisi, nomor_punggung, foto_path }) => ({
  id,
  nama,
  nim,
  posisi,
  nomor_punggung,
  foto_url: toFotoUrl(foto_path),
});

const toStat = (row) => ({
  id: row.id,
  ...Object.fromEntries(STAT_COLUMNS.map((f) => [f, row[f]])),
  reb: hitungReb(row),
});

const findStat = (id, options) =>
  findByIdOrFail(PlayerStat, id, 'Statistik tidak ditemukan', options);

// ---------- statistik satu pertandingan ----------

const cocokkanTotal = (match, stats) => {
  const total = stats.reduce((jumlah, row) => jumlah + row.poin, 0);
  return {
    total_poin_pemain: total,
    skor_tim: match.skor_tim,
    // Belum ada statistik sama sekali bukan ketidakcocokan
    peringatan:
      stats.length > 0 && total !== match.skor_tim
        ? `Total poin pemain (${total}) berbeda dengan skor tim (${match.skor_tim})`
        : null,
  };
};

const cekTotal = async (match, transaction) =>
  cocokkanTotal(
    match,
    await PlayerStat.findAll({ where: { match_id: match.id }, attributes: ['poin'], transaction })
  );

const boxScore = async (match, transaction) => {
  const pemain = await match.getRoster({
    attributes: PEMAIN_FIELDS,
    joinTableAttributes: [],
    order: [['nama', 'ASC'], ['id', 'ASC']],
    transaction,
  });
  const stats = await PlayerStat.findAll({ where: { match_id: match.id }, transaction });
  const perUser = new Map(stats.map((row) => [row.user_id, row]));

  const { id, lawan, tanggal, jenis, status, skor_tim, skor_lawan, hasil } = match;
  return {
    match: { id, lawan, tanggal, jenis, status, skor_tim, skor_lawan, hasil },
    rows: pemain.map((user) => {
      const stat = perUser.get(user.id);
      return {
        user: toPemain(user),
        stat: stat ? toStat(stat) : null,
        eff: stat ? hitungEff(stat) : null,
      };
    }),
    ...cocokkanTotal(match, stats),
  };
};

const getMatchStats = async (matchId, user) => {
  const data = await boxScore(await findMatch(matchId));
  if (isPengurus(user)) return data;

  const rows = data.rows.filter((row) => row.user.id === user.id);
  if (rows.length === 0) throw AppError.forbidden('Kamu tidak ada di roster pertandingan ini');
  // Total tim tidak ikut dikirim: dari selisihnya poin pemain lain bisa ditebak (REQ-STA-7)
  return { ...data, rows, total_poin_pemain: null, peringatan: null };
};

// Hanya field input yang disimpan; `poin` dari client diabaikan
const toKolom = (input) => {
  const kolom = Object.fromEntries(INPUT_FIELDS.map((f) => [f, input[f]]));
  return { ...kolom, poin: hitungPoin(kolom) };
};

// Baris pertandingan dikunci, jadi roster dan skor tidak berubah selama statistik disimpan
const saveMatchStats = (matchId, stats) =>
  sequelize.transaction(async (transaction) => {
    const match = await lockMatch(matchId, transaction);
    if (match.status !== 'SELESAI') {
      throw AppError.conflict('Isi skor pertandingan dulu sebelum input statistik');
    }

    const roster = await MatchRoster.findAll({ where: { match_id: match.id }, transaction });
    const idRoster = new Set(roster.map((row) => row.user_id));
    const tidakValid = stats.map((s) => s.user_id).filter((id) => !idRoster.has(id));
    if (tidakValid.length > 0) {
      throw AppError.badRequest(
        `Pemain berikut tidak ada di roster: ${tidakValid.join(', ')}`,
        { id_tidak_valid: tidakValid }
      );
    }

    await PlayerStat.bulkCreate(
      stats.map((s) => ({ match_id: match.id, user_id: s.user_id, ...toKolom(s) })),
      {
        transaction,
        validate: true,
        conflictAttributes: ['match_id', 'user_id'],
        updateOnDuplicate: STAT_COLUMNS,
      }
    );
    return boxScore(match, transaction);
  });

// Kunci pertandingannya dulu, baru baca barisnya, supaya urutan kunci sama dengan saveMatchStats
const denganStatTerkunci = (statId, aksi) =>
  sequelize.transaction(async (transaction) => {
    const { match_id: matchId } = await findStat(statId, { transaction });
    const match = await lockMatch(matchId, transaction);
    return aksi(await findStat(statId, { transaction }), match, transaction);
  });

// Field yang tidak dikirim memakai nilai lama; hasil gabungannya divalidasi utuh
const update = (statId, input) =>
  denganStatTerkunci(statId, async (row, match, transaction) => {
    const gabungan = Object.fromEntries(
      INPUT_FIELDS.map((f) => [f, input[f] === undefined ? row[f] : input[f]])
    );
    assertStat(gabungan);
    await row.update(toKolom(gabungan), { transaction });
    return {
      match_id: match.id,
      user_id: row.user_id,
      stat: toStat(row),
      eff: hitungEff(row),
      ...(await cekTotal(match, transaction)),
    };
  });

const remove = (statId) =>
  denganStatTerkunci(statId, async (row, match, transaction) => {
    await row.destroy({ transaction });
    return cekTotal(match, transaction);
  });

// ---------- ringkasan per pemain ----------

// Menjumlahkan di database: [{ user, ringkasan }] untuk pemain yang punya minimal satu statistik
const ringkasanPerPemain = async (whereUser, whereMatch = {}) => {
  const users = await User.findAll({ where: whereUser, attributes: PEMAIN_FIELDS });
  const rows = await PlayerStat.findAll({
    where: { user_id: users.map((user) => user.id) },
    include: [{ model: Match, attributes: [], where: whereMatch, required: true }],
    attributes: [
      'user_id',
      [fn('COUNT', col('PlayerStat.id')), 'games'],
      ...STAT_COLUMNS.map((f) => [fn('SUM', col(`PlayerStat.${f}`)), f]),
    ],
    group: ['PlayerStat.user_id'],
    raw: true,
  });

  const perUser = new Map(rows.map((row) => [row.user_id, row]));
  return users
    .filter((user) => perUser.has(user.id))
    .map((user) => {
      const row = perUser.get(user.id);
      const jumlah = Object.fromEntries(STAT_COLUMNS.map((f) => [f, Number(row[f])]));
      return { user: toPemain(user), ringkasan: rangkumTotal(jumlah, Number(row.games)) };
    })
    .sort((a, b) => a.user.nama.localeCompare(b.user.nama, 'id') || a.user.id - b.user.id);
};

const listPlayers = async (query) => {
  const where = { status: 'AKTIF' };
  if (!isEmpty(query.posisi)) where.posisi = query.posisi;
  if (!isEmpty(query.q)) {
    where[Op.or] = [{ nama: mengandung(query.q) }, { nim: mengandung(query.q) }];
  }

  const semua = await ringkasanPerPemain(where);
  const { options, pagination } = buatHalaman(query);
  return {
    items: semua
      .slice(options.offset, options.offset + options.limit)
      .map(({ user, ringkasan: { games, ppg, rpg, apg, eff, fg_pct } }) => ({
        ...user,
        games,
        ppg,
        rpg,
        apg,
        eff,
        fg_pct,
      })),
    pagination: pagination(semua.length),
  };
};

const leaderboard = async (query) => {
  const kategori = query.kategori || 'ppg';
  const minGames = Number(query.min_games) || 1;
  const limit = Math.min(Number(query.limit) || DEFAULT_LEADERBOARD, MAKS_LEADERBOARD);
  const attempt = ATTEMPT[kategori];

  const semua = await ringkasanPerPemain(
    { status: 'AKTIF' },
    isEmpty(query.jenis) ? {} : { jenis: query.jenis }
  );
  const items = semua
    .filter(({ ringkasan }) => ringkasan.games >= minGames)
    .filter(({ ringkasan }) => !attempt || ringkasan.totals[attempt] >= MIN_ATTEMPT)
    .map(({ user, ringkasan }) => ({ user, games: ringkasan.games, nilai: ringkasan[kategori] }))
    .sort((a, b) => b.nilai - a.nilai); // stabil: nilai sama tetap urut nama
  return { kategori, items: beriRank(items).slice(0, limit) };
};

// ---------- satu pemain ----------

const toLog = (row) => {
  const { id, ...stat } = toStat(row);
  const { lawan, tanggal, jenis, hasil } = row.Match;
  return { stat_id: id, match_id: row.match_id, tanggal, lawan, jenis, hasil, ...stat, eff: hitungEff(row) };
};

const getPlayer = async (userId, viewer, query) => {
  if (!isPengurus(viewer) && String(viewer.id) !== String(userId)) {
    throw AppError.forbidden('Akses ditolak');
  }
  const user = await findByIdOrFail(User, userId, 'Pemain tidak ditemukan', {
    attributes: PEMAIN_FIELDS,
  });
  const rows = await PlayerStat.findAll({
    where: { user_id: user.id },
    include: [{ model: Match, required: true }],
    order: [...TERBARU_DULU, ['id', 'DESC']],
  });

  const log = rows.map(toLog);
  const cari = isEmpty(query.lawan) ? '' : query.lawan.trim().toLowerCase();
  return {
    player: toPemain(user),
    ringkasan: rangkum(rows),
    tren: log
      .slice(0, Number(query.n) || DEFAULT_TREN)
      .reverse()
      .map(({ match_id, tanggal, lawan, poin, reb, ast, stl, blk, eff }) => ({
        match_id,
        tanggal,
        lawan,
        poin,
        reb,
        ast,
        stl,
        blk,
        eff,
      })),
    // Filter lawan hanya untuk game_log; ringkasan dan tren tetap dari semua pertandingan
    game_log: log.filter((item) => item.lawan.toLowerCase().includes(cari)),
  };
};

const search = async (viewer, query) => {
  const where = {};
  if (!isPengurus(viewer)) where.user_id = viewer.id;
  if (!isEmpty(query.q)) {
    const cocok = mengandung(query.q);
    where[Op.or] = [
      { '$Match.lawan$': cocok },
      ...(isPengurus(viewer) ? [{ '$User.nama$': cocok }] : []),
    ];
  }

  const { options, pagination } = buatHalaman(query);
  const { rows, count } = await PlayerStat.findAndCountAll({
    where,
    include: [
      { model: Match, required: true },
      { model: User, attributes: ['id', 'nama'], required: true },
    ],
    order: [...TERBARU_DULU, [User, 'nama', 'ASC'], ['id', 'ASC']],
    subQuery: false,
    ...options,
  });
  return {
    items: rows.map((row) => ({
      stat_id: row.id,
      match_id: row.match_id,
      tanggal: row.Match.tanggal,
      lawan: row.Match.lawan,
      pemain: { id: row.User.id, nama: row.User.nama },
      poin: row.poin,
      reb: hitungReb(row),
      ast: row.ast,
      eff: hitungEff(row),
    })),
    pagination: pagination(count),
  };
};

module.exports = {
  ringkasanPerPemain,
  getMatchStats,
  saveMatchStats,
  update,
  remove,
  listPlayers,
  leaderboard,
  getPlayer,
  search,
};
