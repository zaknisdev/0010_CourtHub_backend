'use strict';

const { Model } = require('sequelize');

// Tabel penghubung Match <-> User. Batas maksimal 12 pemain dicek di service.
module.exports = (sequelize, DataTypes) => {
  class MatchRoster extends Model {}

  MatchRoster.init(
    {
      match_id: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true },
      user_id: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true },
    },
    {
      sequelize,
      modelName: 'MatchRoster',
      tableName: 'match_rosters',
      underscored: true,
      timestamps: false,
    }
  );

  // Tanpa kolom id
  MatchRoster.removeAttribute('id');

  return MatchRoster;
};
