const { error } = require('../utils/response');

// eslint-disable-next-line no-unused-vars
const notFound = (req, res, next) =>
  error(res, `Route ${req.method} ${req.originalUrl} tidak ditemukan`, 404);

module.exports = notFound;
