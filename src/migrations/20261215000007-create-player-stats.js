'use strict';

const TABLE = 'player_stats';

const STAT_FIELDS = [
  'menit', 'poin', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta',
  'oreb', 'dreb', 'ast', 'stl', 'blk', 'tov',
];

const CHECKS = {
  ...Object.fromEntries(STAT_FIELDS.map((f) => [`player_stats_${f}_check`, `${f} >= 0`])),
  player_stats_pf_check: 'pf BETWEEN 0 AND 5',
  player_stats_fg_check: 'fgm <= fga',
  player_stats_tp_check: 'tpm <= tpa',
  player_stats_ft_check: 'ftm <= fta',
};

const UNIQUES = {
  player_stats_match_id_user_id_unique: ['match_id', 'user_id'],
};

const INDEXES = {
  player_stats_match_id_idx: { fields: ['match_id'] },
  player_stats_user_id_idx: { fields: ['user_id'] },
};

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const statColumns = Object.fromEntries(
      [...STAT_FIELDS, 'pf'].map((f) => [
        f,
        { type: Sequelize.SMALLINT, allowNull: false, defaultValue: 0 },
      ])
    );

    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        TABLE,
        {
          id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
          match_id: {
            type: Sequelize.INTEGER,
            allowNull: false,
            references: { model: 'matches', key: 'id' },
            onDelete: 'CASCADE',
            onUpdate: 'CASCADE',
          },
          user_id: {
            type: Sequelize.INTEGER,
            allowNull: false,
            references: { model: 'users', key: 'id' },
            onDelete: 'RESTRICT',
            onUpdate: 'CASCADE',
          },
          ...statColumns,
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
