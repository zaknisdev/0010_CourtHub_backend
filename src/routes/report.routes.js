const express = require('express');
const reportController = require('../controllers/report.controller');
const { authenticate, authorize, requirePasswordChanged } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const schemas = require('../validators/report.validators');

const router = express.Router();

// Semuanya khusus Pengurus
router.use(authenticate, requirePasswordChanged, authorize('PENGURUS'));

router.get('/attendance', validate(schemas.attendance, 'query'), reportController.attendance);
router.get('/fees', validate(schemas.fees, 'query'), reportController.fees);
router.get('/stats', validate(schemas.stats, 'query'), reportController.stats);

module.exports = router;
