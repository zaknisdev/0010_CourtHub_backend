const aiService = require('../services/ai.service');
const { success } = require('../utils/response');

const evaluation = async (req, res) => {
  const data = await aiService.evaluation(req.user, req.body);
  return success(res, 'Evaluasi performa pemain', data);
};

const training = async (req, res) => {
  const data = await aiService.training(req.user, req.body);
  return success(res, 'Rekomendasi program latihan', data);
};

const startingFive = async (req, res) => {
  const data = await aiService.startingFive(req.user, req.body);
  return success(res, 'Saran starting five', data);
};

const list = async (req, res) => {
  const data = await aiService.list(req.user, req.query);
  return success(res, 'Riwayat analisis AI', data);
};

const detail = async (req, res) => {
  const data = await aiService.getById(req.user, req.params.id);
  return success(res, 'Detail analisis AI', data);
};

const quota = async (req, res) => {
  const data = await aiService.getQuota(req.user.id);
  return success(res, 'Kuota analisis AI', data);
};

module.exports = { evaluation, training, startingFive, list, detail, quota };
