const express = require('express');
const feeController = require('../controllers/fee.controller');
const { authenticate, authorize, requirePasswordChanged } = require('../middlewares/auth');
const uploadBukti = require('../middlewares/uploadBukti');
const { validate } = require('../middlewares/validate');
const schemas = require('../validators/fee.validators');

const router = express.Router();

router.use(authenticate, requirePasswordChanged);

// Semua role, untuk dirinya sendiri
router.get('/me', validate(schemas.me, 'query'), feeController.me);
// Pemilik dan status diperiksa sebelum multer, supaya file yang pasti ditolak tidak ikut tersimpan
router.post(
  '/payments/:paymentId/proof',
  feeController.checkUpload,
  uploadBukti,
  feeController.uploadProof
);
// Pemilik pembayaran atau Pengurus (dicek di service)
router.get('/payments/:paymentId/bukti', feeController.sendBukti);

// Khusus Pengurus
router.use(authorize('PENGURUS'));

router.get('/', validate(schemas.list, 'query'), feeController.list);
router.post('/', validate(schemas.create), feeController.create);
router.get('/recap', validate(schemas.recap, 'query'), feeController.recap);
router.post('/reminders/run', feeController.runReminders);

router.patch('/payments/:paymentId/verify', feeController.verify);
router.patch('/payments/:paymentId/reject', validate(schemas.reject), feeController.reject);
router.patch('/payments/:paymentId/cash', feeController.cash);
router.patch('/payments/:paymentId/revert', validate(schemas.revert), feeController.revert);

router.get('/:id', validate(schemas.detail, 'query'), feeController.detail);
router.put('/:id', validate(schemas.update), feeController.update);
router.delete('/:id', feeController.remove);
router.post('/:id/sync', feeController.sync);

module.exports = router;
