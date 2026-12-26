// Dipakai oleh aplikasi (src/models/index.js) dan sequelize-cli (lewat .sequelizerc).
// dotenv di-load di sini supaya sequelize-cli juga bisa membaca DATABASE_URL.
require('dotenv').config({ quiet: true });

const baseConfig = {
  use_env_variable: 'DATABASE_URL',
  dialect: 'postgres',
  dialectOptions: {
    ssl: {
      require: true,
      rejectUnauthorized: false,
    },
  },
  logging: false,
  // Default Sequelize 5 membuat 50 presensi bersamaan melewati target 2 detik (NFR-PERF-3, 5).
  // Pooler Supabase (session mode) menerima maksimal 15 koneksi dari semua proses sekaligus.
  pool: { max: 10 },
  define: {
    underscored: true,
    timestamps: true,
  },
};

module.exports = {
  development: { ...baseConfig },
  production: { ...baseConfig },
};
