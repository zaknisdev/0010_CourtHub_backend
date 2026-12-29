const express = require('express');
const authController = require('../controllers/auth.controller');
const { authenticate } = require('../middlewares/auth');
const {
  loginMenitLimiter,
  registerMenitLimiter,
  loginLimiter,
  registerLimiter,
  refreshLimiter,
  gantiPasswordLimiter,
} = require('../middlewares/rateLimit');
const { validate } = require('../middlewares/validate');
const schemas = require('../validators/auth.validators');

const router = express.Router();

// Publik
router.post(
  '/register',
  registerMenitLimiter,
  validate(schemas.register),
  registerLimiter,
  authController.register
);
router.post(
  '/login',
  loginMenitLimiter,
  validate(schemas.login),
  loginLimiter,
  authController.login
);
router.post('/refresh', validate(schemas.refresh), refreshLimiter, authController.refresh);

// Wajib token (requirePasswordChanged sengaja TIDAK dipasang di sini)
router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, authController.me);
router.put(
  '/password',
  authenticate,
  validate(schemas.changePassword),
  gantiPasswordLimiter,
  authController.changePassword
);

module.exports = router;
