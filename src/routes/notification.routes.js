const express = require('express');
const notificationController = require('../controllers/notification.controller');
const { authenticate, requirePasswordChanged } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const schemas = require('../validators/notification.validators');

const router = express.Router();

// Semua role, hanya untuk notifikasi miliknya sendiri
router.use(authenticate, requirePasswordChanged);

router.get('/', validate(schemas.list, 'query'), notificationController.list);
router.get('/unread-count', notificationController.unreadCount);
router.get('/since', validate(schemas.since, 'query'), notificationController.since);
router.patch('/read-all', validate(schemas.readAll, 'query'), notificationController.readAll);
router.patch('/:id/read', notificationController.read);
router.delete('/:id', notificationController.remove);

module.exports = router;
