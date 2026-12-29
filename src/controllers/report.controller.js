const reportService = require('../services/report.service');
const { success } = require('../utils/response');

const attendance = async (req, res) => {
  const data = await reportService.attendance(req.query);
  return success(res, 'Laporan presensi', data);
};

const fees = async (req, res) => {
  const data = await reportService.fees(req.query);
  return success(res, 'Laporan iuran', data);
};

const stats = async (req, res) => {
  const data = await reportService.stats(req.query);
  return success(res, 'Laporan statistik pemain', data);
};

module.exports = { attendance, fees, stats };
