const express = require('express');
const profileController = require('../controllers/profile.controller');
const { authenticate, requirePasswordChanged } = require('../middlewares/auth');
const uploadFoto = require('../middlewares/uploadFoto');
const { validate, onlyFields } = require('../middlewares/validate');
const schemas = require('../validators/profile.validators');

const router = express.Router();

router.use(authenticate, requirePasswordChanged);

router.get('/', profileController.detail);
router.patch(
  '/',
  onlyFields(Object.keys(schemas.update)),
  validate(schemas.update),
  profileController.update
);
router.post('/photo', uploadFoto, profileController.uploadPhoto);
router.delete('/photo', profileController.deletePhoto);

module.exports = router;
