const express = require('express');
const matchController = require('../controllers/match.controller');
const statController = require('../controllers/stat.controller');
const { authenticate, authorize, requirePasswordChanged } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const schemas = require('../validators/match.validators');
const { validateStats } = require('../validators/stat.validators');

const router = express.Router();

router.use(authenticate, requirePasswordChanged);

// Semua role
router.get('/', validate(schemas.list, 'query'), matchController.list);
router.get('/:id', matchController.detail);
// Anggota: hanya jika ada di roster, dan hanya barisnya sendiri (dicek di service)
router.get('/:id/stats', statController.matchStats);

// Khusus Pengurus
router.use(authorize('PENGURUS'));

router.post('/', validate(schemas.create), matchController.create);
router.put('/:id', validate(schemas.update), matchController.update);
router.put('/:id/roster', validate(schemas.roster), matchController.setRoster);
router.put('/:id/score', validate(schemas.score), matchController.setScore);
router.put('/:id/stats', validateStats, statController.saveMatchStats);
router.patch('/:id/cancel', validate(schemas.cancel), matchController.cancel);
router.delete('/:id', matchController.remove);

module.exports = router;
