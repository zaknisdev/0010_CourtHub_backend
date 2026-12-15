'use strict';

const { Model } = require('sequelize');
const { AI_TIPE } = require('../constants/enums');

module.exports = (sequelize, DataTypes) => {
  class AiAnalysis extends Model {
    static associate(models) {
      AiAnalysis.belongsTo(models.User, { foreignKey: 'target_user_id', as: 'target' });
      AiAnalysis.belongsTo(models.User, { foreignKey: 'created_by', as: 'creator' });
      AiAnalysis.belongsTo(models.Match, { foreignKey: 'match_id' });
    }
  }

  AiAnalysis.init(
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      tipe: {
        type: DataTypes.STRING(12),
        allowNull: false,
        validate: { isIn: [AI_TIPE] },
      },
      target_user_id: { type: DataTypes.INTEGER, allowNull: true },
      match_id: { type: DataTypes.INTEGER, allowNull: true },
      input_ringkas: { type: DataTypes.JSONB, allowNull: false },
      hasil: { type: DataTypes.JSONB, allowNull: false },
      created_by: { type: DataTypes.INTEGER, allowNull: false },
    },
    {
      sequelize,
      modelName: 'AiAnalysis',
      tableName: 'ai_analyses',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: false,
    }
  );

  return AiAnalysis;
};
