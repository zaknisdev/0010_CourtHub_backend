const profileService = require('../services/profile.service');
const { success } = require('../utils/response');

const detail = async (req, res) => {
  const data = await profileService.getProfile(req.user.id);
  return success(res, 'Data profil', data);
};

const update = async (req, res) => {
  const data = await profileService.updateProfile(req.user.id, req.body);
  return success(res, 'Profil diperbarui', data);
};

const uploadPhoto = async (req, res) => {
  const data = await profileService.simpanFoto(req.user.id, req.file);
  return success(res, 'Foto profil diperbarui', data);
};

const deletePhoto = async (req, res) => {
  const data = await profileService.hapusFoto(req.user.id);
  return success(res, 'Foto profil dihapus', data);
};

module.exports = { detail, update, uploadPhoto, deletePhoto };
