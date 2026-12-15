'use strict';

const { Model } = require('sequelize');
const { NOTIFICATION_TIPE } = require('../constants/enums');

module.exports = (sequelize, DataTypes) => {
  class Notification extends Model {
    static associate(models) {
      Notification.belongsTo(models.User, { foreignKey: 'user_id' });
    }
  }

  Notification.init(
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      user_id: { type: DataTypes.INTEGER, allowNull: false },
      judul: { type: DataTypes.STRING(100), allowNull: false },
      isi: { type: DataTypes.TEXT, allowNull: false },
      tipe: {
        type: DataTypes.STRING(20),
        allowNull: false,
        validate: { isIn: [NOTIFICATION_TIPE] },
      },
      dibaca: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    },
    {
      sequelize,
      modelName: 'Notification',
      tableName: 'notifications',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: false,
    }
  );

  return Notification;
};
