const express = require('express');
const attendanceController = require('../controllers/attendance.controller');
const { authenticate, authorize, requirePasswordChanged } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const schemas = require('../validators/attendance.validators');

const router = express.Router();

router.use(authenticate, requirePasswordChanged);

// Semua role. /sessions/active harus sebelum /sessions/:id.
router.get('/sessions/active', attendanceController.activeSession);
router.post('/scan', validate(schemas.scan), attendanceController.scan);
router.post('/permission', validate(schemas.permission), attendanceController.permission);
router.get('/me', validate(schemas.history, 'query'), attendanceController.history);

// Khusus Pengurus
router.use(authorize('PENGURUS'));

router.post('/sessions', validate(schemas.openSession), attendanceController.openSession);
router.get('/sessions', validate(schemas.listSessions, 'query'), attendanceController.listSessions);
router.get('/sessions/:id', attendanceController.sessionDetail);
router.patch('/sessions/:id/close', attendanceController.closeSession);
router.post(
  '/sessions/:id/records',
  validate(schemas.createRecord),
  attendanceController.createRecord
);
router.patch('/records/:id', validate(schemas.updateRecord), attendanceController.updateRecord);
router.get('/recap', validate(schemas.recap, 'query'), attendanceController.recap);

module.exports = router;
