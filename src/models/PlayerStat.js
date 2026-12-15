'use strict';

const { Model } = require('sequelize');
const { PLAYER_STAT_FIELDS } = require('../constants/enums');

module.exports = (sequelize, DataTypes) => {
  class PlayerStat extends Model {
    static associate(models) {
      PlayerStat.belongsTo(models.Match, { foreignKey: 'match_id' });
      PlayerStat.belongsTo(models.User, { foreignKey: 'user_id' });
    }
  }

  const statAttributes = Object.fromEntries(
    PLAYER_STAT_FIELDS.map((f) => [
      f,
      { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 0, validate: { min: 0 } },
    ])
  );

  PlayerStat.init(
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      match_id: { type: DataTypes.INTEGER, allowNull: false },
      user_id: { type: DataTypes.INTEGER, allowNull: false },
      ...statAttributes,
      pf: {
        type: DataTypes.SMALLINT,
        allowNull: false,
        defaultValue: 0,
        validate: { min: 0, max: 5 },
      },
    },
    {
      sequelize,
      modelName: 'PlayerStat',
      tableName: 'player_stats',
      underscored: true,
      timestamps: false,
      indexes: [{ unique: true, fields: ['match_id', 'user_id'] }],
      validate: {
        madeTidakMelebihiAttempt() {
          const pairs = [
            ['fgm', 'fga'],
            ['tpm', 'tpa'],
            ['ftm', 'fta'],
          ];
          for (const [made, att] of pairs) {
            if ((this[made] ?? 0) > (this[att] ?? 0)) {
              throw new Error(`${made} tidak boleh lebih besar dari ${att}`);
            }
          }
        },
      },
    }
  );

  return PlayerStat;
};
