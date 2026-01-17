'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('content_briefs', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
      },
      club_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'clubs',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      creator_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      title: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      event_details: {
        type: Sequelize.JSONB,
        allowNull: false,
      },
      target_audience: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      theme: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      output_types: {
        type: Sequelize.ARRAY(Sequelize.ENUM('poster', 'social_post', 'reel', 'email_copy')),
        allowNull: false,
      },
      voice_input_url: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      reference_images: {
        type: Sequelize.ARRAY(Sequelize.STRING),
        allowNull: false,
        defaultValue: [],
      },
      status: {
        type: Sequelize.ENUM('draft', 'submitted', 'processing', 'completed', 'failed'),
        allowNull: false,
        defaultValue: 'draft',
      },
      processing_metadata: {
        type: Sequelize.JSONB,
        allowNull: true,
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
    await queryInterface.addIndex('content_briefs', ['club_id']);
    await queryInterface.addIndex('content_briefs', ['creator_id']);
    await queryInterface.addIndex('content_briefs', ['status']);
    await queryInterface.addIndex('content_briefs', ['created_at']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('content_briefs');
  }
};