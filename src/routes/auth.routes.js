const express = require('express');
const authController = require('../controllers/auth.controller');
const { authenticate, authorize } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const schemas = require('../validators/auth.validators');
const { success } = require('../utils/response');

const router = express.Router();

// Publik
router.post('/register', validate(schemas.register), authController.register);
router.post('/login', validate(schemas.login), authController.login);
router.post('/refresh', validate(schemas.refresh), authController.refresh);

// Wajib token (requirePasswordChanged sengaja TIDAK dipasang di sini)
router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, authController.me);
router.put('/password', authenticate, validate(schemas.changePassword), authController.changePassword);

// TODO: route percobaan untuk mengetes 403 (authorize). HAPUS setelah ada route fitur Pengurus.
router.get('/pengurus-only', authenticate, authorize('PENGURUS'), (req, res) =>
  success(res, 'OK Pengurus', { id: req.user.id, role: req.user.role })
);

module.exports = router;
