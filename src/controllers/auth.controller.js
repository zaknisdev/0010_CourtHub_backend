const authService = require('../services/auth.service');
const { success } = require('../utils/response');

const register = async (req, res) => {
  const user = await authService.register(req.body);
  return success(res, 'Registrasi berhasil, menunggu persetujuan Pengurus', user, 201);
};

const login = async (req, res) => {
  const data = await authService.login(req.body);
  return success(res, 'Login berhasil', data);
};

const refresh = async (req, res) => {
  const data = await authService.refresh(req.body);
  return success(res, 'Token diperbarui', data);
};

const logout = async (req, res) => {
  await authService.logout(req.user.id);
  return success(res, 'Logout berhasil');
};

const me = async (req, res) => {
  const user = await authService.getMe(req.user.id);
  return success(res, 'Data user', user);
};

const changePassword = async (req, res) => {
  await authService.changePassword(req.user.id, req.body);
  return success(res, 'Password berhasil diganti, silakan login ulang di perangkat lain');
};

module.exports = { register, login, refresh, logout, me, changePassword };
