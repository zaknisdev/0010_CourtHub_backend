const express = require('express');
const aiController = require('../controllers/ai.controller');
const { authenticate, authorize, requirePasswordChanged } = require('../middlewares/auth');
const { aiLimiter } = require('../middlewares/rateLimit');
const { validate } = require('../middlewares/validate');
const schemas = require('../validators/ai.validators');

const router = express.Router();

router.use(aiLimiter, authenticate, requirePasswordChanged);

// Anggota hanya untuk dirinya sendiri (dicek di service)
router.post('/evaluation', validate(schemas.evaluation), aiController.evaluation);
router.post('/training', validate(schemas.training), aiController.training);
router.get('/analyses', validate(schemas.list, 'query'), aiController.list);
router.get('/analyses/:id', aiController.detail);
router.get('/quota', aiController.quota);

// Khusus Pengurus
router.post(
  '/starting-five',
  authorize('PENGURUS'),
  validate(schemas.startingFive),
  aiController.startingFive
);

module.exports = router;
