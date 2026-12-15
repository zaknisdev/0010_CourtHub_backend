'use strict';

const { Model } = require('sequelize');
const { ROLE, USER_STATUS, POSISI } = require('../constants/enums');

const SECRET_FIELDS = ['password_hash', 'refresh_token_hash'];

module.exports = (sequelize, DataTypes) => {
  class User extends Model {
    static associate(models) {
      User.hasMany(models.Attendance, { foreignKey: 'user_id' });
      User.hasMany(models.PlayerStat, { foreignKey: 'user_id' });
      User.hasMany(models.FeePayment, { foreignKey: 'user_id', as: 'payments' });
      User.hasMany(models.Notification, { foreignKey: 'user_id' });
      User.belongsToMany(models.Match, {
        through: models.MatchRoster,
        foreignKey: 'user_id',
        otherKey: 'match_id',
        as: 'matches',
      });
    }
  }

  User.init(
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      nama: { type: DataTypes.STRING(100), allowNull: false },
      nim: { type: DataTypes.STRING(20), allowNull: false, unique: true },
      email: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true,
        validate: { isEmail: true },
      },
      password_hash: { type: DataTypes.STRING(255), allowNull: false },
      no_hp: { type: DataTypes.STRING(15), allowNull: false },
      role: {
        type: DataTypes.STRING(10),
        allowNull: false,
        defaultValue: 'ANGGOTA',
        validate: { isIn: [ROLE] },
      },
      status: {
        type: DataTypes.STRING(10),
        allowNull: false,
        defaultValue: 'MENUNGGU',
        validate: { isIn: [USER_STATUS] },
      },
      posisi: {
        type: DataTypes.STRING(2),
        allowNull: true,
        validate: { isIn: [POSISI] },
      },
      nomor_punggung: { type: DataTypes.SMALLINT, allowNull: true },
      tinggi_cm: { type: DataTypes.SMALLINT, allowNull: true, validate: { min: 1 } },
      angkatan: { type: DataTypes.SMALLINT, allowNull: false },
      foto_path: { type: DataTypes.STRING(255), allowNull: true },
      harus_ganti_password: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      refresh_token_hash: { type: DataTypes.STRING(255), allowNull: true },
    },
    {
      sequelize,
      modelName: 'User',
      tableName: 'users',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: false,
      defaultScope: {
        attributes: { exclude: SECRET_FIELDS },
      },
      scopes: {
        // User.scope('withSecret') -> ikut menyertakan password_hash & refresh_token_hash
        withSecret: {
          attributes: { include: SECRET_FIELDS },
        },
      },
    }
  );

  return User;
};
