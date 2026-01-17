'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('assets', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
      },
      pack_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'creative_packs',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      type: {
        type: Sequelize.ENUM('poster', 'social_post', 'reel', 'email_copy'),
        allowNull: false,
      },
      name: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      content_data: {
        type: Sequelize.JSONB,
        allowNull: false,
      },
      export_formats: {
        type: Sequelize.ARRAY(Sequelize.ENUM('png', 'pdf', 'mp4', 'svg', 'json')),
        allowNull: false,
        defaultValue: [],
      },
      file_urls: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: {},
      },
      version: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
      status: {
        type: Sequelize.ENUM('generating', 'draft', 'in_review', 'approved', 'rejected', 'published', 'archived'),
        allowNull: false,
        defaultValue: 'draft',
      },
      compliance_score: {
        type: Sequelize.JSONB,
        allowNull: true,
      },
      dimensions: {
        type: Sequelize.JSONB,
        allowNull: true,
      },
      file_size_bytes: {
        type: Sequelize.BIGINT,
        allowNull: true,
      },
      metadata: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: {},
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
    await queryInterface.addIndex('assets', ['pack_id']);
    await queryInterface.addIndex('assets', ['type']);
    await queryInterface.addIndex('assets', ['status']);
    await queryInterface.addIndex('assets', ['version']);
    await queryInterface.addIndex('assets', ['created_at']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('assets');
  }
};