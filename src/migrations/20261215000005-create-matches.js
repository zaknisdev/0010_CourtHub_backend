'use strict';

const TABLE = 'matches';

const CHECKS = {
  matches_jenis_check: "jenis IN ('SPARRING','LIGA','TURNAMEN')",
  matches_status_check: "status IN ('TERJADWAL','SELESAI','DIBATALKAN')",
  matches_skor_tim_check: 'skor_tim >= 0',
  matches_skor_lawan_check: 'skor_lawan >= 0',
  matches_hasil_check: "hasil IN ('MENANG','KALAH')",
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
          lawan: { type: Sequelize.STRING(100), allowNull: false },
          tanggal: { type: Sequelize.DATEONLY, allowNull: false },
          jam: { type: Sequelize.TIME, allowNull: false },
          lokasi: { type: Sequelize.STRING(100), allowNull: false },
          jenis: { type: Sequelize.STRING(10), allowNull: false },
          status: { type: Sequelize.STRING(12), allowNull: false, defaultValue: 'TERJADWAL' },
          skor_kuarter: { type: Sequelize.JSONB, allowNull: true },
          skor_tim: { type: Sequelize.SMALLINT, allowNull: true },
          skor_lawan: { type: Sequelize.SMALLINT, allowNull: true },
          hasil: { type: Sequelize.STRING(6), allowNull: true },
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
