const attendanceService = require('../services/attendance.service');
const { success } = require('../utils/response');

const openSession = async (req, res) => {
  const data = await attendanceService.openSession(req.body.schedule_id);
  return success(res, 'Sesi presensi dibuka', data, 201);
};

const closeSession = async (req, res) => {
  const data = await attendanceService.closeSession(req.params.id);
  return success(res, 'Sesi presensi ditutup', data);
};

const listSessions = async (req, res) => {
  const data = await attendanceService.listSessions(req.query);
  return success(res, 'Daftar sesi presensi', data);
};

const sessionDetail = async (req, res) => {
  const data = await attendanceService.getSession(req.params.id);
  return success(res, 'Detail sesi presensi', data);
};

const activeSession = async (req, res) => {
  const data = await attendanceService.getActiveSession(req.user);
  return success(res, data ? 'Sesi presensi terbuka' : 'Tidak ada sesi presensi terbuka', data);
};

const createRecord = async (req, res) => {
  const data = await attendanceService.createRecord(req.params.id, req.body);
  return success(res, 'Presensi berhasil dicatat', data, 201);
};

const updateRecord = async (req, res) => {
  const data = await attendanceService.updateRecord(req.params.id, req.body);
  return success(res, 'Status presensi diperbarui', data);
};

const scan = async (req, res) => {
  const data = await attendanceService.scan(req.user.id, req.body.kode);
  return success(res, 'Presensi berhasil', data, 201);
};

const permission = async (req, res) => {
  const data = await attendanceService.requestPermission(req.user.id, req.body);
  return success(res, 'Pengajuan berhasil dicatat', data, 201);
};

const recap = async (req, res) => {
  const data = await attendanceService.recap(req.query);
  return success(res, 'Rekap kehadiran', data);
};

const history = async (req, res) => {
  const data = await attendanceService.history(req.user.id, req.query);
  return success(res, 'Riwayat presensi', data);
};

module.exports = {
  openSession,
  closeSession,
  listSessions,
  sessionDetail,
  activeSession,
  createRecord,
  updateRecord,
  scan,
  permission,
  recap,
  history,
};
