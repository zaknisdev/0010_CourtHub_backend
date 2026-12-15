'use strict';

const { Model } = require('sequelize');
const { MATCH_JENIS, MATCH_STATUS, MATCH_HASIL } = require('../constants/enums');

module.exports = (sequelize, DataTypes) => {
  class Match extends Model {
    static associate(models) {
      Match.hasMany(models.PlayerStat, { foreignKey: 'match_id' });
      Match.belongsToMany(models.User, {
        through: models.MatchRoster,
        foreignKey: 'match_id',
        otherKey: 'user_id',
        as: 'roster',
      });
    }
  }

  Match.init(
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      lawan: { type: DataTypes.STRING(100), allowNull: false },
      tanggal: { type: DataTypes.DATEONLY, allowNull: false },
      jam: { type: DataTypes.TIME, allowNull: false },
      lokasi: { type: DataTypes.STRING(100), allowNull: false },
      jenis: {
        type: DataTypes.STRING(10),
        allowNull: false,
        validate: { isIn: [MATCH_JENIS] },
      },
      status: {
        type: DataTypes.STRING(12),
        allowNull: false,
        defaultValue: 'TERJADWAL',
        validate: { isIn: [MATCH_STATUS] },
      },
      skor_kuarter: { type: DataTypes.JSONB, allowNull: true },
      skor_tim: { type: DataTypes.SMALLINT, allowNull: true, validate: { min: 0 } },
      skor_lawan: { type: DataTypes.SMALLINT, allowNull: true, validate: { min: 0 } },
      hasil: {
        type: DataTypes.STRING(6),
        allowNull: true,
        validate: { isIn: [MATCH_HASIL] },
      },
    },
    {
      sequelize,
      modelName: 'Match',
      tableName: 'matches',
      underscored: true,
      timestamps: false,
    }
  );

  return Match;
};
