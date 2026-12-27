const { jalankanPengingat } = require('../jobs/feeReminder.job');
const feeService = require('../services/fee.service');
const AppError = require('../utils/AppError');
const { BUKTI_DIR } = require('../utils/fileStorage');
const { success } = require('../utils/response');

// ---------- tagihan (Pengurus) ----------

const list = async (req, res) => {
  const data = await feeService.list(req.query);
  return success(res, 'Daftar tagihan iuran', data);
};

const detail = async (req, res) => {
  const data = await feeService.getById(req.params.id, req.query);
  return success(res, 'Detail tagihan iuran', data);
};

const create = async (req, res) => {
  const data = await feeService.create(req.body);
  return success(res, 'Tagihan iuran berhasil dibuat', data, 201);
};

const update = async (req, res) => {
  const data = await feeService.update(req.params.id, req.body);
  return success(res, 'Tagihan iuran diperbarui', data);
};

const remove = async (req, res) => {
  await feeService.remove(req.params.id);
  return success(res, 'Tagihan iuran dihapus');
};

const sync = async (req, res) => {
  const data = await feeService.sync(req.params.id);
  return success(res, `${data.ditambahkan} anggota ditambahkan ke tagihan`, data);
};

const recap = async (req, res) => {
  const data = await feeService.recap(req.query);
  return success(res, 'Rekap iuran', data);
};

const runReminders = async (req, res) => {
  const data = await jalankanPengingat();
  return success(res, `${data.dibuat} pengingat dikirim`, data);
};

// ---------- pembayaran (Pengurus) ----------

const verify = async (req, res) => {
  const data = await feeService.verify(req.params.paymentId, req.user.id);
  return success(res, 'Pembayaran diverifikasi', data);
};

const reject = async (req, res) => {
  const data = await feeService.reject(req.params.paymentId, req.body);
  return success(res, 'Bukti pembayaran ditolak', data);
};

const cash = async (req, res) => {
  const data = await feeService.cash(req.params.paymentId, req.user.id);
  return success(res, 'Pembayaran tunai dicatat', data);
};

const revert = async (req, res) => {
  const data = await feeService.revert(req.params.paymentId, req.body);
  return success(res, 'Status pembayaran dikembalikan ke belum bayar', data);
};

// ---------- anggota ----------

const me = async (req, res) => {
  const data = await feeService.getMine(req.user.id, req.query);
  return success(res, 'Tagihan iuran saya', data);
};

// Middleware sebelum uploadBukti
const checkUpload = async (req, res, next) => {
  await feeService.assertBolehUnggah(req.params.paymentId, req.user.id);
  return next();
};

const uploadProof = async (req, res) => {
  const data = await feeService.uploadProof(req.params.paymentId, req.user.id, req.file);
  return success(res, 'Bukti pembayaran diunggah, menunggu verifikasi', data);
};

const sendBukti = async (req, res, next) => {
  const namaFile = await feeService.getNamaFileBukti(req.params.paymentId, req.user);
  const options = {
    root: BUKTI_DIR,
    cacheControl: false,
    headers: { 'Cache-Control': 'private, no-store' },
  };
  return res.sendFile(namaFile, options, (err) => {
    if (!err || res.headersSent || err.code === 'ECONNABORTED') return;
    // Tercatat di database tapi filenya sudah tidak ada
    next(err.status === 404 ? AppError.notFound(feeService.MSG_TANPA_BUKTI) : err);
  });
};

module.exports = {
  list,
  detail,
  create,
  update,
  remove,
  sync,
  recap,
  runReminders,
  verify,
  reject,
  cash,
  revert,
  me,
  checkUpload,
  uploadProof,
  sendBukti,
};
