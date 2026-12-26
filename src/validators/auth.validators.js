const { rules } = require('../middlewares/validate');

const { required, string, email, minLength, maxLength, maxBytes, matches, sameAs } = rules;

// bcrypt hanya memakai 72 byte pertama; sisanya diabaikan diam-diam, jadi ditolak.
// Hanya untuk password BARU: password lama & login tidak dibatasi supaya akun lama tetap bisa masuk.
const passwordBaru = [
  required(),
  string(),
  minLength(8),
  maxBytes(72, 'terlalu panjang (maksimal 72 karakter)'),
];

const register = {
  nama: [required(), string(), maxLength(100)],
  nim: [required(), matches(/^\d{11}$/, 'harus 11 digit angka')],
  email: [required(), string(), email(), maxLength(100)],
  password: passwordBaru,
  konfirmasi_password: [required(), sameAs('password', 'tidak sama dengan password')],
  no_hp: [required(), matches(/^\d{10,15}$/, 'hanya boleh angka, 10-15 digit')],
  angkatan: [required(), matches(/^\d{4}$/, 'harus angka 4 digit')],
};

const login = {
  email: [required(), string()],
  password: [required(), string()],
};

const refresh = {
  refreshToken: [required(), string()],
};

const changePassword = {
  password_lama: [required(), string()],
  password_baru: passwordBaru,
  konfirmasi_password: [required(), sameAs('password_baru', 'tidak sama dengan password_baru')],
};

module.exports = { register, login, refresh, changePassword };
