const memberService = require('../services/member.service');
const profileService = require('../services/profile.service');
const { success } = require('../utils/response');

const list = async (req, res) => {
  const data = await memberService.list(req.query);
  return success(res, 'Daftar anggota', data);
};

const detail = async (req, res) => {
  const data = await memberService.getById(req.params.id, req.user);
  return success(res, 'Detail anggota', data);
};

const create = async (req, res) => {
  const data = await memberService.create(req.body);
  return success(res, 'Anggota berhasil ditambahkan', data, 201);
};

const update = async (req, res) => {
  const data = await memberService.update(req.params.id, req.body);
  return success(res, 'Data anggota diperbarui', data);
};

const approve = async (req, res) => {
  const data = await memberService.approve(req.params.id);
  return success(res, 'Pendaftaran disetujui', data);
};

const reject = async (req, res) => {
  const data = await memberService.reject(req.params.id, req.body);
  return success(res, 'Pendaftaran ditolak', data);
};

const deactivate = async (req, res) => {
  const data = await memberService.deactivate(req.params.id, req.user.id);
  return success(res, 'Anggota dinonaktifkan', data);
};

const activate = async (req, res) => {
  const data = await memberService.activate(req.params.id);
  return success(res, 'Anggota diaktifkan', data);
};

const changeRole = async (req, res) => {
  const data = await memberService.changeRole(req.params.id, req.body, req.user.id);
  return success(res, 'Role anggota diperbarui', data);
};

const resetPassword = async (req, res) => {
  const data = await memberService.resetPassword(req.params.id, req.user.id);
  return success(res, 'Password berhasil direset', data);
};

const uploadPhoto = async (req, res) => {
  const data = await profileService.simpanFoto(req.params.id, req.file);
  return success(res, 'Foto anggota diperbarui', data);
};

const deletePhoto = async (req, res) => {
  const data = await profileService.hapusFoto(req.params.id);
  return success(res, 'Foto anggota dihapus', data);
};

module.exports = {
  list,
  detail,
  create,
  update,
  approve,
  reject,
  deactivate,
  activate,
  changeRole,
  resetPassword,
  uploadPhoto,
  deletePhoto,
};
