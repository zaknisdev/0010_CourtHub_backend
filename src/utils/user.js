const crypto = require('crypto');

const BCRYPT_COST = 10;
const SECRET_FIELDS = ['password_hash', 'refresh_token_hash'];

const normalizeEmail = (email) => String(email).trim().toLowerCase();

// Data user untuk response: tanpa hash password & refresh token
const toSafeUser = (user) => {
  const plain = user.get({ plain: true });
  SECRET_FIELDS.forEach((f) => delete plain[f]);
  return plain;
};

// Tanpa karakter yang mudah tertukar saat dibaca/diketik (0/O, 1/l/I)
const TEMP_PASSWORD_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

// Password sementara acak: huruf + angka, dijamin berisi keduanya
const generateTempPassword = (length = 10) => {
  let password;
  do {
    password = Array.from(
      { length },
      () => TEMP_PASSWORD_CHARS[crypto.randomInt(TEMP_PASSWORD_CHARS.length)]
    ).join('');
  } while (!/[A-Za-z]/.test(password) || !/\d/.test(password));
  return password;
};

module.exports = { BCRYPT_COST, normalizeEmail, toSafeUser, generateTempPassword };
