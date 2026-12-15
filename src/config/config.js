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
  define: {
    underscored: true,
    timestamps: true,
  },
};

module.exports = {
  development: { ...baseConfig },
  production: { ...baseConfig },
};
