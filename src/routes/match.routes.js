const express = require('express');
const matchController = require('../controllers/match.controller');
const { authenticate, authorize, requirePasswordChanged } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const schemas = require('../validators/match.validators');

const router = express.Router();

router.use(authenticate, requirePasswordChanged);

// Semua role
router.get('/', validate(schemas.list, 'query'), matchController.list);
router.get('/:id', matchController.detail);

// Khusus Pengurus
router.use(authorize('PENGURUS'));

router.post('/', validate(schemas.create), matchController.create);
router.put('/:id', validate(schemas.update), matchController.update);
router.put('/:id/roster', validate(schemas.roster), matchController.setRoster);
router.put('/:id/score', validate(schemas.score), matchController.setScore);
router.patch('/:id/cancel', validate(schemas.cancel), matchController.cancel);
router.delete('/:id', matchController.remove);

module.exports = router;
