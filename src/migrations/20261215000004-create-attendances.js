'use strict';

const TABLE = 'attendances';

const CHECKS = {
  attendances_status_check: "status IN ('HADIR','TERLAMBAT','IZIN','SAKIT','ALPA')",
};

const UNIQUES = {
  attendances_session_id_user_id_unique: ['session_id', 'user_id'],
};

const INDEXES = {
  attendances_session_id_idx: { fields: ['session_id'] },
  attendances_user_id_idx: { fields: ['user_id'] },
};

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        TABLE,
        {
          id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
          session_id: {
            type: Sequelize.INTEGER,
            allowNull: false,
            references: { model: 'attendance_sessions', key: 'id' },
            onDelete: 'RESTRICT',
            onUpdate: 'CASCADE',
          },
          user_id: {
            type: Sequelize.INTEGER,
            allowNull: false,
            references: { model: 'users', key: 'id' },
            onDelete: 'RESTRICT',
            onUpdate: 'CASCADE',
          },
          status: { type: Sequelize.STRING(10), allowNull: false },
          waktu: { type: Sequelize.DATE, allowNull: false },
          alasan: { type: Sequelize.TEXT, allowNull: true },
        },
        { transaction }
      );

      for (const [name, expr] of Object.entries(CHECKS)) {
        await queryInterface.sequelize.query(
          `ALTER TABLE "${TABLE}" ADD CONSTRAINT "${name}" CHECK (${expr})`,
          { transaction }
        );
      }

      for (const [name, fields] of Object.entries(UNIQUES)) {
        await queryInterface.addConstraint(TABLE, { type: 'unique', name, fields, transaction });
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
      for (const name of [...Object.keys(UNIQUES), ...Object.keys(CHECKS)]) {
        await queryInterface.removeConstraint(TABLE, name, { transaction });
      }
      await queryInterface.dropTable(TABLE, { transaction });
    });
  },
};
