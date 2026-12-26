const express = require('express');
const memberController = require('../controllers/member.controller');
const { authenticate, authorize, requirePasswordChanged } = require('../middlewares/auth');
const uploadFoto = require('../middlewares/uploadFoto');
const { validate } = require('../middlewares/validate');
const schemas = require('../validators/member.validators');

const router = express.Router();

router.use(authenticate, requirePasswordChanged);

// Pengurus: siapa saja. Anggota: hanya dirinya sendiri (dicek di service).
router.get('/:id', memberController.detail);

// Khusus Pengurus. Sengaja tidak ada DELETE permanen (REQ-MBR-8), pakai deactivate.
router.use(authorize('PENGURUS'));

router.get('/', validate(schemas.list, 'query'), memberController.list);
router.post('/', validate(schemas.create), memberController.create);
router.put('/:id', validate(schemas.update), memberController.update);
router.patch('/:id/approve', memberController.approve);
router.patch('/:id/reject', validate(schemas.reject), memberController.reject);
router.patch('/:id/deactivate', memberController.deactivate);
router.patch('/:id/activate', memberController.activate);
router.patch('/:id/role', validate(schemas.changeRole), memberController.changeRole);
router.post('/:id/reset-password', memberController.resetPassword);
router.post('/:id/photo', uploadFoto, memberController.uploadPhoto);
router.delete('/:id/photo', memberController.deletePhoto);

module.exports = router;
