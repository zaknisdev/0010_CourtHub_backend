const express = require('express');
const statController = require('../controllers/stat.controller');
const { authenticate, authorize, requirePasswordChanged } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const schemas = require('../validators/stat.validators');

// Statistik per pertandingan (/matches/:id/stats) ada di match.routes.js
const router = express.Router();

router.use(authenticate, requirePasswordChanged);

// Semua role. Anggota hanya bisa melihat datanya sendiri (dicek di service), kecuali leaderboard.
router.get('/me', validate(schemas.player, 'query'), statController.me);
router.get('/leaderboard', validate(schemas.leaderboard, 'query'), statController.leaderboard);
router.get('/search', validate(schemas.search, 'query'), statController.search);
router.get('/players/:userId', validate(schemas.player, 'query'), statController.player);

// Khusus Pengurus
router.use(authorize('PENGURUS'));

router.get('/players', validate(schemas.players, 'query'), statController.players);
router.put('/:statId', statController.update);
router.delete('/:statId', statController.remove);

module.exports = router;
