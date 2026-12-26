const express = require('express');
const authController = require('../controllers/auth.controller');
const { authenticate } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const schemas = require('../validators/auth.validators');

const router = express.Router();

// Publik
router.post('/register', validate(schemas.register), authController.register);
router.post('/login', validate(schemas.login), authController.login);
router.post('/refresh', validate(schemas.refresh), authController.refresh);

// Wajib token (requirePasswordChanged sengaja TIDAK dipasang di sini)
router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, authController.me);
router.put('/password', authenticate, validate(schemas.changePassword), authController.changePassword);

module.exports = router;
