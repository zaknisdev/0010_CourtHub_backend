'use strict';

const TABLE = 'schedules';

const CHECKS = {
  schedules_jam_check: 'jam_selesai > jam_mulai',
  schedules_status_check: "status IN ('AKTIF','DIBATALKAN')",
};

const INDEXES = {};

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        TABLE,
        {
          id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
          tanggal: { type: Sequelize.DATEONLY, allowNull: false },
          jam_mulai: { type: Sequelize.TIME, allowNull: false },
          jam_selesai: { type: Sequelize.TIME, allowNull: false },
          lokasi: { type: Sequelize.STRING(100), allowNull: false },
          materi: { type: Sequelize.STRING(255), allowNull: true },
          catatan: { type: Sequelize.TEXT, allowNull: true },
          berulang: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
          status: { type: Sequelize.STRING(12), allowNull: false, defaultValue: 'AKTIF' },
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
