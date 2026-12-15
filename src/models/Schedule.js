'use strict';

const { Model } = require('sequelize');
const { SCHEDULE_STATUS } = require('../constants/enums');

module.exports = (sequelize, DataTypes) => {
  class Schedule extends Model {
    static associate(models) {
      Schedule.hasMany(models.AttendanceSession, { foreignKey: 'schedule_id' });
    }
  }

  Schedule.init(
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      tanggal: { type: DataTypes.DATEONLY, allowNull: false },
      jam_mulai: { type: DataTypes.TIME, allowNull: false },
      jam_selesai: { type: DataTypes.TIME, allowNull: false },
      lokasi: { type: DataTypes.STRING(100), allowNull: false },
      materi: { type: DataTypes.STRING(255), allowNull: true },
      catatan: { type: DataTypes.TEXT, allowNull: true },
      berulang: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      status: {
        type: DataTypes.STRING(12),
        allowNull: false,
        defaultValue: 'AKTIF',
        validate: { isIn: [SCHEDULE_STATUS] },
      },
    },
    {
      sequelize,
      modelName: 'Schedule',
      tableName: 'schedules',
      underscored: true,
      timestamps: false,
      validate: {
        jamSelesaiSetelahJamMulai() {
          if (this.jam_mulai && this.jam_selesai && this.jam_selesai <= this.jam_mulai) {
            throw new Error('jam_selesai harus lebih besar dari jam_mulai');
          }
        },
      },
    }
  );

  return Schedule;
};
