'use strict';

const TABLE = 'attendance_sessions';

const CHECKS = {};

const INDEXES = {
  attendance_sessions_schedule_id_idx: { fields: ['schedule_id'] },
};

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        TABLE,
        {
          id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
          schedule_id: {
            type: Sequelize.INTEGER,
            allowNull: false,
            references: { model: 'schedules', key: 'id' },
            onDelete: 'RESTRICT',
            onUpdate: 'CASCADE',
          },
          kode: { type: Sequelize.CHAR(6), allowNull: false, unique: true },
          dibuka_pada: { type: Sequelize.DATE, allowNull: false },
          // null = sesi masih terbuka
          ditutup_pada: { type: Sequelize.DATE, allowNull: true },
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
