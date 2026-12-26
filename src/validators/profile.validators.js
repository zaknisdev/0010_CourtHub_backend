const { rules } = require('../middlewares/validate');

const { notEmpty, matches } = rules;

// Hanya field di sini yang boleh diubah sendiri oleh user
const update = {
  no_hp: [notEmpty(), matches(/^\d{10,15}$/, 'hanya boleh angka, 10-15 digit')],
  tinggi_cm: [
    notEmpty(),
    matches(/^([1-9]\d?|1\d{2}|2[0-4]\d|250)$/, 'harus angka bulat 1-250'),
  ],
};

module.exports = { update };
