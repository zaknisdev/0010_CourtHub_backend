const matchService = require('../services/match.service');
const { success } = require('../utils/response');

const list = async (req, res) => {
  const data = await matchService.list(req.query);
  return success(res, 'Daftar pertandingan', data);
};

const detail = async (req, res) => {
  const data = await matchService.getById(req.params.id);
  return success(res, 'Detail pertandingan', data);
};

const create = async (req, res) => {
  const data = await matchService.create(req.body);
  return success(res, 'Pertandingan berhasil ditambahkan', data, 201);
};

const update = async (req, res) => {
  const data = await matchService.update(req.params.id, req.body);
  return success(res, 'Pertandingan diperbarui', data);
};

const setRoster = async (req, res) => {
  const data = await matchService.setRoster(req.params.id, req.body.user_ids);
  return success(res, 'Roster disimpan', data);
};

const setScore = async (req, res) => {
  const data = await matchService.setScore(req.params.id, req.body.skor_kuarter);
  return success(res, 'Skor disimpan', data);
};

const cancel = async (req, res) => {
  const data = await matchService.cancel(req.params.id, req.body);
  return success(res, 'Pertandingan dibatalkan', data);
};

const remove = async (req, res) => {
  await matchService.remove(req.params.id);
  return success(res, 'Pertandingan dihapus');
};

module.exports = { list, detail, create, update, setRoster, setScore, cancel, remove };
