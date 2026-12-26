const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const getEnv = (key) => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Environment variable ${key} belum diisi di .env`);
  }
  return value;
};

// Dikunci supaya token dengan algoritma lain (mis. "none") selalu ditolak
const ALGORITHM = 'HS256';

// Access token: { id, role }, umur pendek (JWT_EXPIRES_IN, default 15m)
const signAccessToken = (user) =>
  jwt.sign({ id: user.id, role: user.role }, getEnv('JWT_SECRET'), {
    algorithm: ALGORITHM,
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
  });

// Refresh token: { id, jti acak }, umur panjang (JWT_REFRESH_EXPIRES_IN, default 7d).
// jti membuat setiap refresh token unik walau dibuat di detik yang sama.
const signRefreshToken = (user) =>
  jwt.sign({ id: user.id, jti: crypto.randomUUID() }, getEnv('JWT_REFRESH_SECRET'), {
    algorithm: ALGORITHM,
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  });

// Melempar error (JsonWebTokenError / TokenExpiredError) kalau token tidak valid.
const verifyAccessToken = (token) =>
  jwt.verify(token, getEnv('JWT_SECRET'), { algorithms: [ALGORITHM] });
const verifyRefreshToken = (token) =>
  jwt.verify(token, getEnv('JWT_REFRESH_SECRET'), { algorithms: [ALGORITHM] });

// SHA-256, bukan bcrypt: bcrypt hanya memakai 72 byte pertama input,
// sedangkan JWT jauh lebih panjang, sehingga dua token berbeda bisa dianggap sama.
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// Perbandingan hash yang tahan timing attack
const isSameHash = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
};

const generateTokenPair = (user) => {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  return { accessToken, refreshToken, refreshTokenHash: hashToken(refreshToken) };
};

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  hashToken,
  isSameHash,
  generateTokenPair,
};
