const express = require('express');
const { sequelize } = require('../models');
const { success } = require('../utils/response');
const authRoutes = require('./auth.routes');
const memberRoutes = require('./member.routes');
const profileRoutes = require('./profile.routes');
const scheduleRoutes = require('./schedule.routes');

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

module.exports = router;
