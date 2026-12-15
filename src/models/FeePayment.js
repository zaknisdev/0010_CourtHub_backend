'use strict';

const { Model } = require('sequelize');
const { FEE_PAYMENT_STATUS, METODE_BAYAR } = require('../constants/enums');

module.exports = (sequelize, DataTypes) => {
  class FeePayment extends Model {
    static associate(models) {
      FeePayment.belongsTo(models.Fee, { foreignKey: 'fee_id' });
      FeePayment.belongsTo(models.User, { foreignKey: 'user_id', as: 'anggota' });
      FeePayment.belongsTo(models.User, { foreignKey: 'verified_by', as: 'verifier' });
    }
  }

  FeePayment.init(
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      fee_id: { type: DataTypes.INTEGER, allowNull: false },
      user_id: { type: DataTypes.INTEGER, allowNull: false },
      status: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'BELUM_BAYAR',
        validate: { isIn: [FEE_PAYMENT_STATUS] },
      },
      bukti_path: { type: DataTypes.STRING(255), allowNull: true },
      metode: {
        type: DataTypes.STRING(10),
        allowNull: true,
        validate: { isIn: [METODE_BAYAR] },
      },
      verified_by: { type: DataTypes.INTEGER, allowNull: true },
      tanggal: { type: DataTypes.DATE, allowNull: true },
      alasan_tolak: { type: DataTypes.TEXT, allowNull: true },
    },
    {
      sequelize,
      modelName: 'FeePayment',
      tableName: 'fee_payments',
      underscored: true,
      timestamps: false,
      indexes: [{ unique: true, fields: ['fee_id', 'user_id'] }],
    }
  );

  return FeePayment;
};
