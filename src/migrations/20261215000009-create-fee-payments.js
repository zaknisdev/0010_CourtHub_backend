'use strict';

const TABLE = 'fee_payments';

const CHECKS = {
  fee_payments_status_check: "status IN ('BELUM_BAYAR','MENUNGGU_VERIFIKASI','LUNAS')",
  fee_payments_metode_check: "metode IN ('TRANSFER','TUNAI')",
};

const UNIQUES = {
  fee_payments_fee_id_user_id_unique: ['fee_id', 'user_id'],
};

const INDEXES = {
  fee_payments_fee_id_idx: { fields: ['fee_id'] },
  fee_payments_user_id_idx: { fields: ['user_id'] },
  fee_payments_verified_by_idx: { fields: ['verified_by'] },
};

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        TABLE,
        {
          id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
          fee_id: {
            type: Sequelize.INTEGER,
            allowNull: false,
            references: { model: 'fees', key: 'id' },
            onDelete: 'RESTRICT',
            onUpdate: 'CASCADE',
          },
          user_id: {
            type: Sequelize.INTEGER,
            allowNull: false,
            references: { model: 'users', key: 'id' },
            onDelete: 'RESTRICT',
            onUpdate: 'CASCADE',
          },
          status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'BELUM_BAYAR' },
          bukti_path: { type: Sequelize.STRING(255), allowNull: true },
          metode: { type: Sequelize.STRING(10), allowNull: true },
          verified_by: {
            type: Sequelize.INTEGER,
            allowNull: true,
            references: { model: 'users', key: 'id' },
            onDelete: 'RESTRICT',
            onUpdate: 'CASCADE',
          },
          tanggal: { type: Sequelize.DATE, allowNull: true },
          alasan_tolak: { type: Sequelize.TEXT, allowNull: true },
        },
        { transaction }
      );

      for (const [name, expr] of Object.entries(CHECKS)) {
        await queryInterface.sequelize.query(
          `ALTER TABLE "${TABLE}" ADD CONSTRAINT "${name}" CHECK (${expr})`,
          { transaction }
        );
      }

      for (const [name, fields] of Object.entries(UNIQUES)) {
        await queryInterface.addConstraint(TABLE, { type: 'unique', name, fields, transaction });
      }

      for (const [name, opts] of Object.entries(INDEXES)) {
        await queryInterface.addIndex(TABLE, { name, ...opts, transaction });
      }
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const name of Object.keys(INDEXES)) {
        await queryInterface.removeIndex(TABLE, name, { transaction });
      }
      for (const name of [...Object.keys(UNIQUES), ...Object.keys(CHECKS)]) {
        await queryInterface.removeConstraint(TABLE, name, { transaction });
      }
      await queryInterface.dropTable(TABLE, { transaction });
    });
  },
};
