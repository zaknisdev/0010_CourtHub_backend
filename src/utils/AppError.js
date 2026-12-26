// Error yang "sengaja" dilempar service/middleware, dengan status HTTP yang jelas.
// Contoh: throw new AppError('Email sudah terdaftar', 409);
class AppError extends Error {
  constructor(message, statusCode = 500, data = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.data = data;
  }

  static badRequest(message, data = null) {
    return new AppError(message, 400, data);
  }

  static unauthorized(message) {
    return new AppError(message, 401);
  }

  static forbidden(message) {
    return new AppError(message, 403);
  }

  static notFound(message) {
    return new AppError(message, 404);
  }

  static conflict(message, data = null) {
    return new AppError(message, 409, data);
  }
}

module.exports = AppError;
