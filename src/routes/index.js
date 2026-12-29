const express = require('express');
const { sequelize } = require('../models');
const { success } = require('../utils/response');
const aiRoutes = require('./ai.routes');
const attendanceRoutes = require('./attendance.routes');
const authRoutes = require('./auth.routes');
const dashboardRoutes = require('./dashboard.routes');
const feeRoutes = require('./fee.routes');
const matchRoutes = require('./match.routes');
const memberRoutes = require('./member.routes');
const notificationRoutes = require('./notification.routes');
const profileRoutes = require('./profile.routes');
const reportRoutes = require('./report.routes');
const scheduleRoutes = require('./schedule.routes');
const statRoutes = require('./stat.routes');

const router = express.Router();

router.get('/health', async (req, res, next) => {
  try {
    await sequelize.authenticate();
    return success(res, 'Server & database OK', { time: new Date().toISOString() });
  } catch (err) {
    err.status = 503;
    err.message = `Database tidak dapat diakses: ${err.message}`;
    return next(err);
  }
});

router.use('/auth', authRoutes);
router.use('/members', memberRoutes);
router.use('/profile', profileRoutes);
router.use('/schedules', scheduleRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/matches', matchRoutes);
router.use('/stats', statRoutes);
router.use('/fees', feeRoutes);
router.use('/ai', aiRoutes);
router.use('/notifications', notificationRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/reports', reportRoutes);

module.exports = router;
