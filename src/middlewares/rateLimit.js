const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const AppError = require('../utils/AppError');
const { normalizeEmail } = require('../utils/user');

// Hitungan disimpan di memori proses: kembali nol saat server restart, dan tidak dibagi
// antar proses. Kalau server dijalankan lebih dari satu instance, pakai store bersama (mis. Redis).

const MENIT = 60 * 1000;

// `pesan` boleh berupa fungsi (retryAfter dalam detik) => teks
const createLimiter = ({ pesan, ...options }) =>
  rateLimit({
    standardHeaders: 'draft-6', // RateLimit-Limit, RateLimit-Remaining, RateLimit-Reset
    legacyHeaders: false,
    handler: (req, res, next) => {
      const sisaMs = req.rateLimit.resetTime.getTime() - Date.now();
      const retryAfter = Math.max(1, Math.ceil(sisaMs / 1000));
      const teks =
        typeof pesan === 'function'
          ? pesan(retryAfter)
          : `${pesan}, coba lagi dalam ${Math.ceil(retryAfter / 60)} menit`;
      next(new AppError(teks, 429, { retryAfter }));
    },
    ...options,
  });

// Hanya response dengan status ini yang dihitung sebagai percobaan gagal
const hanyaHitung = (status) => ({
  skipSuccessfulRequests: true,
  requestWasSuccessful: (req, res) => res.statusCode !== status,
});

const ipKey = (req) => ipKeyGenerator(req.ip);

// Batas umum: semua request dihitung, berhasil maupun gagal. Pasang paling depan.
const perMenit = (limit) =>
  createLimiter({
    windowMs: MENIT,
    limit,
    pesan: () => 'Terlalu banyak percobaan, coba lagi sebentar lagi',
  });

const loginMenitLimiter = perMenit(10);
const registerMenitLimiter = perMenit(10);
const aiLimiter = perMenit(20);

const MSG_LOGIN = 'Terlalu banyak percobaan login gagal';

// Batas untuk percobaan yang gagal. Pasang limiter login SETELAH validate, supaya email dipastikan berupa teks.

// Tebak password satu akun. Kuncinya email + IP, bukan IP saja, karena satu Wi-Fi kampus
// bisa berbagi satu IP; dan bukan email saja, supaya orang lain tidak bisa mengunci akun korban.
const loginAkunLimiter = createLimiter({
  windowMs: 15 * MENIT,
  limit: 5,
  keyGenerator: (req) => `${ipKey(req)}|${normalizeEmail(req.body.email)}`,
  pesan: MSG_LOGIN,
  ...hanyaHitung(401),
});

// Satu IP mencoba banyak akun berbeda (password spraying)
const loginIpLimiter = createLimiter({
  windowMs: 15 * MENIT,
  limit: 50,
  pesan: MSG_LOGIN,
  ...hanyaHitung(401),
});

const registerLimiter = createLimiter({
  windowMs: 60 * MENIT,
  limit: 30,
  pesan: 'Terlalu banyak pendaftaran dari jaringan ini',
});

const refreshLimiter = createLimiter({
  windowMs: 15 * MENIT,
  limit: 100,
  pesan: 'Terlalu banyak permintaan token',
  ...hanyaHitung(401),
});

// Tebak password lama memakai access token curian. Pasang setelah authenticate & validate,
// jadi 400 yang dihitung hanya "Password lama salah", bukan kesalahan pengisian form.
const gantiPasswordLimiter = createLimiter({
  windowMs: 15 * MENIT,
  limit: 5,
  keyGenerator: (req) => `user:${req.user.id}`,
  pesan: 'Terlalu banyak percobaan ganti password',
  ...hanyaHitung(400),
});

module.exports = {
  loginMenitLimiter,
  registerMenitLimiter,
  aiLimiter,
  loginLimiter: [loginIpLimiter, loginAkunLimiter],
  registerLimiter,
  refreshLimiter,
  gantiPasswordLimiter,
};
