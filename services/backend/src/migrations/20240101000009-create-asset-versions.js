'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('asset_versions', {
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
      version_number: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      content_data: {
        type: Sequelize.JSONB,
        allowNull: false,
        comment: 'Canvas/SVG content data for this version',
      },
      changes_summary: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Summary of changes made in this version',
      },
      created_by: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      approval_status: {
        type: Sequelize.ENUM('draft', 'pending_review', 'approved', 'rejected', 'archived'),
        allowNull: false,
        defaultValue: 'draft',
      },
      approved_by: {
        type: Sequelize.UUID,
        allowNull: true,
        references: {
          model: 'users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      approved_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      rejection_reason: {
        type: Sequelize.TEXT,
        allowNull: true,
        comment: 'Reason for rejection if status is rejected',
      },
      is_locked: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        comment: 'Whether this version is locked from further edits',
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
    await queryInterface.addIndex('asset_versions', ['asset_id']);
    await queryInterface.addIndex('asset_versions', ['version_number']);
    await queryInterface.addIndex('asset_versions', ['approval_status']);
    await queryInterface.addIndex('asset_versions', ['created_by']);
    
    // Add unique constraint for asset_id + version_number
    await queryInterface.addIndex('asset_versions', {
      fields: ['asset_id', 'version_number'],
      unique: true,
      name: 'asset_versions_asset_id_version_number_unique'
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('asset_versions');
  }
};