const statService = require('../services/stat.service');
const { success } = require('../utils/response');

const matchStats = async (req, res) => {
  const data = await statService.getMatchStats(req.params.id, req.user);
  return success(res, 'Statistik pertandingan', data);
};

const saveMatchStats = async (req, res) => {
  const data = await statService.saveMatchStats(req.params.id, req.body.stats);
  return success(res, 'Statistik disimpan', data);
};

const update = async (req, res) => {
  const data = await statService.update(req.params.statId, req.body || {});
  return success(res, 'Statistik diperbarui', data);
};

const remove = async (req, res) => {
  const data = await statService.remove(req.params.statId);
  return success(res, 'Statistik dihapus', data);
};

const players = async (req, res) => {
  const data = await statService.listPlayers(req.query);
  return success(res, 'Statistik pemain', data);
};

const player = async (req, res) => {
  const data = await statService.getPlayer(req.params.userId, req.user, req.query);
  return success(res, 'Profil statistik pemain', data);
};

const me = async (req, res) => {
  const data = await statService.getPlayer(req.user.id, req.user, req.query);
  return success(res, 'Statistik saya', data);
};

const leaderboard = async (req, res) => {
  const data = await statService.leaderboard(req.query);
  return success(res, 'Papan peringkat', data);
};

const search = async (req, res) => {
  const data = await statService.search(req.user, req.query);
  return success(res, 'Hasil pencarian statistik', data);
};

module.exports = {
  matchStats,
  saveMatchStats,
  update,
  remove,
  players,
  player,
  me,
  leaderboard,
  search,
};
