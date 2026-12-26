const express = require('express');
const scheduleController = require('../controllers/schedule.controller');
const { authenticate, authorize, requirePasswordChanged } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const schemas = require('../validators/schedule.validators');

const router = express.Router();

router.use(authenticate, requirePasswordChanged);

// Semua role
router.get('/', validate(schemas.list, 'query'), scheduleController.list);
router.get('/:id', scheduleController.detail);

// Khusus Pengurus
router.use(authorize('PENGURUS'));

router.post('/', validate(schemas.create), scheduleController.create);
router.put('/:id', validate(schemas.update), scheduleController.update);
router.patch('/:id/cancel', validate(schemas.cancel), scheduleController.cancel);
router.delete('/:id', scheduleController.remove);

module.exports = router;
