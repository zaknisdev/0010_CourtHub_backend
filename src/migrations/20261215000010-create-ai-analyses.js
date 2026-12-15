'use strict';

const TABLE = 'ai_analyses';

const CHECKS = {
  ai_analyses_tipe_check: "tipe IN ('EVALUASI','LATIHAN','STARTING5')",
};

const INDEXES = {
  ai_analyses_target_user_id_idx: { fields: ['target_user_id'] },
  ai_analyses_match_id_idx: { fields: ['match_id'] },
  ai_analyses_created_by_idx: { fields: ['created_by'] },
  // untuk cek batas 10 analisis per hari per pengguna
  ai_analyses_created_by_created_at_idx: { fields: ['created_by', 'created_at'] },
};

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        TABLE,
        {
          id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
          tipe: { type: Sequelize.STRING(12), allowNull: false },
          target_user_id: {
            type: Sequelize.INTEGER,
            allowNull: true,
            references: { model: 'users', key: 'id' },
            onDelete: 'RESTRICT',
            onUpdate: 'CASCADE',
          },
          match_id: {
            type: Sequelize.INTEGER,
            allowNull: true,
            references: { model: 'matches', key: 'id' },
            onDelete: 'SET NULL',
            onUpdate: 'CASCADE',
          },
          input_ringkas: { type: Sequelize.JSONB, allowNull: false },
          hasil: { type: Sequelize.JSONB, allowNull: false },
          created_by: {
            type: Sequelize.INTEGER,
            allowNull: false,
            references: { model: 'users', key: 'id' },
            onDelete: 'RESTRICT',
            onUpdate: 'CASCADE',
          },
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
