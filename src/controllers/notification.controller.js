const notificationService = require('../services/notification.service');
const { success } = require('../utils/response');

const list = async (req, res) => {
  const data = await notificationService.list(req.user.id, req.query);
  return success(res, 'Daftar notifikasi', data);
};

const unreadCount = async (req, res) => {
  const data = await notificationService.unreadCount(req.user.id);
  return success(res, 'Jumlah notifikasi belum dibaca', data);
};

const since = async (req, res) => {
  const data = await notificationService.since(req.user.id, req.query);
  return success(res, 'Notifikasi baru', data);
};

const read = async (req, res) => {
  const data = await notificationService.markRead(req.user.id, req.params.id);
  return success(res, 'Notifikasi ditandai dibaca', data);
};

const readAll = async (req, res) => {
  const data = await notificationService.markAllRead(req.user.id, req.query);
  return success(res, `${data.diperbarui} notifikasi ditandai dibaca`, data);
};

const remove = async (req, res) => {
  await notificationService.remove(req.user.id, req.params.id);
  return success(res, 'Notifikasi dihapus');
};

module.exports = { list, unreadCount, since, read, readAll, remove };
