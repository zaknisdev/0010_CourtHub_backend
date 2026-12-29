const express = require('express');
const dashboardController = require('../controllers/dashboard.controller');
const { authenticate, authorize, requirePasswordChanged } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticate, requirePasswordChanged);

// Semua role, untuk dirinya sendiri
router.get('/anggota', dashboardController.anggota);

// Khusus Pengurus
router.get('/pengurus', authorize('PENGURUS'), dashboardController.pengurus);

module.exports = router;
