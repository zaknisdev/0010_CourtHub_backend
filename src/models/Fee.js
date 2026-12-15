'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Fee extends Model {
    static associate(models) {
      Fee.hasMany(models.FeePayment, { foreignKey: 'fee_id' });
    }
  }

  Fee.init(
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      periode: { type: DataTypes.STRING(20), allowNull: false },
      nominal: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 1 } },
      jatuh_tempo: { type: DataTypes.DATEONLY, allowNull: false },
    },
    {
      sequelize,
      modelName: 'Fee',
      tableName: 'fees',
      underscored: true,
      timestamps: false,
    }
  );

  return Fee;
};
