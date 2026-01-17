'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('creative_packs', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
      },
      brief_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'content_briefs',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      name: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      generation_metadata: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: {},
      },
      status: {
        type: Sequelize.ENUM('generating', 'completed', 'failed', 'archived'),
        allowNull: false,
        defaultValue: 'generating',
      },
      total_assets: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      completed_assets: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW,
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW,
      },
    });

    // Add indexes
    await queryInterface.addIndex('creative_packs', ['brief_id']);
    await queryInterface.addIndex('creative_packs', ['status']);
    await queryInterface.addIndex('creative_packs', ['created_at']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('creative_packs');
  }
};