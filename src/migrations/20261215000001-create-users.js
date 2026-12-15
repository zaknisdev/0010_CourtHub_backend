'use strict';

const TABLE = 'users';

const CHECKS = {
  users_role_check: "role IN ('PENGURUS','ANGGOTA')",
  users_status_check: "status IN ('MENUNGGU','AKTIF','NONAKTIF')",
  users_posisi_check: "posisi IN ('PG','SG','SF','PF','C')",
  users_tinggi_cm_check: 'tinggi_cm > 0',
};

const INDEXES = {
  // nomor punggung hanya unik di antara anggota yang AKTIF
  users_nomor_punggung_aktif_unique: {
    fields: ['nomor_punggung'],
    unique: true,
    where: { status: 'AKTIF' },
  },
};

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        TABLE,
        {
          id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
          nama: { type: Sequelize.STRING(100), allowNull: false },
          nim: { type: Sequelize.STRING(20), allowNull: false, unique: true },
          email: { type: Sequelize.STRING(100), allowNull: false, unique: true },
          password_hash: { type: Sequelize.STRING(255), allowNull: false },
          no_hp: { type: Sequelize.STRING(15), allowNull: false },
          role: { type: Sequelize.STRING(10), allowNull: false, defaultValue: 'ANGGOTA' },
          status: { type: Sequelize.STRING(10), allowNull: false, defaultValue: 'MENUNGGU' },
          posisi: { type: Sequelize.STRING(2), allowNull: true },
          nomor_punggung: { type: Sequelize.SMALLINT, allowNull: true },
          tinggi_cm: { type: Sequelize.SMALLINT, allowNull: true },
          angkatan: { type: Sequelize.SMALLINT, allowNull: false },
          foto_path: { type: Sequelize.STRING(255), allowNull: true },
          harus_ganti_password: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
          refresh_token_hash: { type: Sequelize.STRING(255), allowNull: true },
          created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
        },
        { transaction }
      );

      for (const [name, expr] of Object.entries(CHECKS)) {
        await queryInterface.sequelize.query(
          `ALTER TABLE "${TABLE}" ADD CONSTRAINT "${name}" CHECK (${expr})`,
          { transaction }
        );
      }

      for (const [name, opts] of Object.entries(INDEXES)) {
        await queryInterface.addIndex(TABLE, { name, ...opts, transaction });
      }
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const name of Object.keys(INDEXES)) {
        await queryInterface.removeIndex(TABLE, name, { transaction });
      }
      for (const name of Object.keys(CHECKS)) {
        await queryInterface.removeConstraint(TABLE, name, { transaction });
      }
      await queryInterface.dropTable(TABLE, { transaction });
    });
  },
};
