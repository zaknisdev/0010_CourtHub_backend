const dashboardService = require('../services/dashboard.service');
const { success } = require('../utils/response');

const pengurus = async (req, res) => {
  const data = await dashboardService.pengurus(req.user);
  return success(res, 'Dashboard pengurus', data);
};

const anggota = async (req, res) => {
  const data = await dashboardService.anggota(req.user);
  return success(res, 'Dashboard anggota', data);
};

module.exports = { pengurus, anggota };
