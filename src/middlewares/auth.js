const { User } = require('../models');
const AppError = require('../utils/AppError');
const { verifyAccessToken } = require('../utils/token');

const INVALID_TOKEN = 'Token tidak valid atau kedaluwarsa';

// Wajib login. Header: Authorization: Bearer <accessToken>
const authenticate = async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw AppError.unauthorized(INVALID_TOKEN);
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw AppError.unauthorized(INVALID_TOKEN);
  }

  // Ambil ulang dari DB supaya role/status selalu terbaru
  // (mis. akun dinonaktifkan saat access token masih berlaku).
  const user = await User.findByPk(payload.id, {
    attributes: ['id', 'role', 'status', 'harus_ganti_password'],
  });

  if (!user || user.status !== 'AKTIF') {
    throw AppError.unauthorized('Akun tidak ditemukan atau tidak aktif');
  }

  req.user = {
    id: user.id,
    role: user.role,
    harus_ganti_password: user.harus_ganti_password,
  };
  return next();
};

// Pakai setelah authenticate. Contoh: authorize('PENGURUS')
const authorize =
  (...roles) =>
  (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw AppError.forbidden('Akses ditolak');
    }
    return next();
  };

// Pakai setelah authenticate di route fitur
// (JANGAN di /auth/me, /auth/password, /auth/logout).
const requirePasswordChanged = (req, res, next) => {
  if (req.user && req.user.harus_ganti_password) {
    throw AppError.forbidden('Ganti password terlebih dahulu');
  }
  return next();
};

module.exports = { authenticate, authorize, requirePasswordChanged };
