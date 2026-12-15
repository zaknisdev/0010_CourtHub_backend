'use strict';

// Batas maksimal 12 pemain per pertandingan dicek di service, bukan di database.
const TABLE = 'match_rosters';

const INDEXES = {
  match_rosters_match_id_idx: { fields: ['match_id'] },
  match_rosters_user_id_idx: { fields: ['user_id'] },
};

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        TABLE,
        {
          // PRIMARY KEY (match_id, user_id), tanpa kolom id
          match_id: {
            type: Sequelize.INTEGER,
            allowNull: false,
            primaryKey: true,
            references: { model: 'matches', key: 'id' },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
          },
          user_id: {
            type: Sequelize.INTEGER,
            allowNull: false,
            primaryKey: true,
            references: { model: 'users', key: 'id' },
            onDelete: 'RESTRICT',
            onUpdate: 'CASCADE',
          },
        },
        { transaction }
      );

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
      await queryInterface.dropTable(TABLE, { transaction });
    });
  },
};
