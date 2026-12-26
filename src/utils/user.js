const crypto = require('crypto');

const BCRYPT_COST = 10;
const SECRET_FIELDS = ['password_hash', 'refresh_token_hash'];

const normalizeEmail = (email) => String(email).trim().toLowerCase();

// Path relatif; aplikasi Android menggabungkannya dengan alamat server
const toFotoUrl = (fotoPath) => (fotoPath ? `/uploads/${fotoPath}` : null);

// Data user untuk response: tanpa hash password & refresh token, ditambah foto_url
const toSafeUser = (user) => {
  const plain = user.get({ plain: true });
  SECRET_FIELDS.forEach((f) => delete plain[f]);
  plain.foto_url = toFotoUrl(plain.foto_path);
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

module.exports = { BCRYPT_COST, normalizeEmail, toFotoUrl, toSafeUser, generateTempPassword };
