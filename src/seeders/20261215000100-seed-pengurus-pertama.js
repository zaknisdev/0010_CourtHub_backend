'use strict';

const bcrypt = require('bcryptjs');

// Data diambil dari .env (dotenv sudah di-load oleh src/config/config.js)
const REQUIRED_ENV = [
  'SEED_PENGURUS_NAMA',
  'SEED_PENGURUS_NIM',
  'SEED_PENGURUS_EMAIL',
  'SEED_PENGURUS_PASSWORD',
  'SEED_PENGURUS_NO_HP',
  'SEED_PENGURUS_ANGKATAN',
];

const getEmail = () => (process.env.SEED_PENGURUS_EMAIL || '').trim().toLowerCase();

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const missing = REQUIRED_ENV.filter((key) => !process.env[key] || !process.env[key].trim());
    if (missing.length) {
      throw new Error(`Isi dulu di .env: ${missing.join(', ')}`);
    }

    const angkatan = Number.parseInt(process.env.SEED_PENGURUS_ANGKATAN, 10);
    if (!Number.isInteger(angkatan)) {
      throw new Error('SEED_PENGURUS_ANGKATAN harus berupa angka, contoh: 2023');
    }

    const email = getEmail();

    const [existing] = await queryInterface.sequelize.query(
      'SELECT id FROM users WHERE email = :email LIMIT 1',
      { replacements: { email } }
    );
    if (existing.length > 0) {
      console.log(`Seeder pengurus dilewati: email ${email} sudah terdaftar.`);
      return;
    }

    const password_hash = await bcrypt.hash(process.env.SEED_PENGURUS_PASSWORD, 10);

    await queryInterface.bulkInsert('users', [
      {
        nama: process.env.SEED_PENGURUS_NAMA.trim(),
        nim: process.env.SEED_PENGURUS_NIM.trim(),
        email,
        password_hash,
        no_hp: process.env.SEED_PENGURUS_NO_HP.trim(),
        role: 'PENGURUS',
        status: 'AKTIF',
        angkatan,
        harus_ganti_password: false,
        created_at: new Date(),
      },
    ]);

    console.log(`Akun pengurus ${email} berhasil dibuat.`);
  },

  async down(queryInterface) {
    const email = getEmail();
    if (!email) {
      throw new Error('SEED_PENGURUS_EMAIL kosong, tidak tahu akun mana yang harus dihapus');
    }
    await queryInterface.bulkDelete('users', { email });
  },
};
