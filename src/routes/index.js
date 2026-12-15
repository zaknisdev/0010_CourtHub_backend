const express = require('express');
const { sequelize } = require('../models');
const { success } = require('../utils/response');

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

module.exports = router;
