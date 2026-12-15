'use strict';

const { Model } = require('sequelize');
const { ATTENDANCE_STATUS } = require('../constants/enums');

module.exports = (sequelize, DataTypes) => {
  class Attendance extends Model {
    static associate(models) {
      Attendance.belongsTo(models.AttendanceSession, { foreignKey: 'session_id' });
      Attendance.belongsTo(models.User, { foreignKey: 'user_id' });
    }
  }

  Attendance.init(
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      session_id: { type: DataTypes.INTEGER, allowNull: false },
      user_id: { type: DataTypes.INTEGER, allowNull: false },
      status: {
        type: DataTypes.STRING(10),
        allowNull: false,
        validate: { isIn: [ATTENDANCE_STATUS] },
      },
      waktu: { type: DataTypes.DATE, allowNull: false },
      alasan: { type: DataTypes.TEXT, allowNull: true },
    },
    {
      sequelize,
      modelName: 'Attendance',
      tableName: 'attendances',
      underscored: true,
      timestamps: false,
      indexes: [{ unique: true, fields: ['session_id', 'user_id'] }],
    }
  );

  return Attendance;
};
