const scheduleService = require('../services/schedule.service');
const { success } = require('../utils/response');

const list = async (req, res) => {
  const data = await scheduleService.list(req.query);
  return success(res, 'Daftar jadwal latihan', data);
};

const detail = async (req, res) => {
  const data = await scheduleService.getById(req.params.id);
  return success(res, 'Detail jadwal latihan', data);
};

const create = async (req, res) => {
  const data = await scheduleService.create(req.body);
  return success(res, 'Jadwal latihan berhasil ditambahkan', data, 201);
};

const update = async (req, res) => {
  const data = await scheduleService.update(req.params.id, req.body);
  return success(res, 'Jadwal latihan diperbarui', data);
};

const cancel = async (req, res) => {
  const data = await scheduleService.cancel(req.params.id, req.body);
  return success(res, 'Jadwal latihan dibatalkan', data);
};

const remove = async (req, res) => {
  await scheduleService.remove(req.params.id);
  return success(res, 'Jadwal latihan dihapus');
};

module.exports = { list, detail, create, update, cancel, remove };
