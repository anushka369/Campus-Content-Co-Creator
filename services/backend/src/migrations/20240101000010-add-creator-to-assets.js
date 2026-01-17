'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('assets', 'creator_id', {
      type: Sequelize.UUID,
      allowNull: true,
      references: {
        model: 'users',
        key: 'id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });

    // Add index for creator_id
    await queryInterface.addIndex('assets', ['creator_id']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('assets', 'creator_id');
  }
};