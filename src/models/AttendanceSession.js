'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class AttendanceSession extends Model {
    static associate(models) {
      AttendanceSession.belongsTo(models.Schedule, { foreignKey: 'schedule_id' });
      AttendanceSession.hasMany(models.Attendance, { foreignKey: 'session_id' });
    }
  }

  AttendanceSession.init(
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      schedule_id: { type: DataTypes.INTEGER, allowNull: false },
      kode: { type: DataTypes.CHAR(6), allowNull: false, unique: true, validate: { len: [6, 6] } },
      dibuka_pada: { type: DataTypes.DATE, allowNull: false },
      // null = sesi masih terbuka
      ditutup_pada: { type: DataTypes.DATE, allowNull: true },
    },
    {
      sequelize,
      modelName: 'AttendanceSession',
      tableName: 'attendance_sessions',
      underscored: true,
      timestamps: false,
    }
  );

  return AttendanceSession;
};
