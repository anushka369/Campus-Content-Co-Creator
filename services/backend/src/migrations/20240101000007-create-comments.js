'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('comments', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
      },
      asset_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'assets',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      parent_comment_id: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'comments',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      element_id: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Canvas element ID for element-specific comments',
      },
      element_type: {
        type: Sequelize.STRING,
        allowNull: true,
        comment: 'Type of canvas element (text, image, shape, etc.)',
      },
      content: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      position_x: {
        type: Sequelize.FLOAT,
        allowNull: true,
        comment: 'X coordinate for visual comment positioning',
      },
      position_y: {
        type: Sequelize.FLOAT,
        allowNull: true,
        comment: 'Y coordinate for visual comment positioning',
      },
      status: {
        type: Sequelize.ENUM('active', 'resolved', 'deleted'),
        allowNull: false,
        defaultValue: 'active',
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
    await queryInterface.addIndex('comments', ['asset_id']);
    await queryInterface.addIndex('comments', ['user_id']);
    await queryInterface.addIndex('comments', ['parent_comment_id']);
    await queryInterface.addIndex('comments', ['element_id']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('comments');
  }
};