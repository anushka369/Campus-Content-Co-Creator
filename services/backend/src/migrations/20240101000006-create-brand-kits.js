'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('brand_kits', {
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
      name: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      version: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
      logos: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: [],
      },
      color_palette: {
        type: Sequelize.JSONB,
        allowNull: false,
        defaultValue: [],
      },
      typography: {
        type: Sequelize.JSONB,
        allowNull: false,
      },
      tone_guidelines: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      usage_rules: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      brand_voice: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      do_and_donts: {
        type: Sequelize.JSONB,
        allowNull: true,
        defaultValue: { dos: [], donts: [] },
      },
      is_active: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      compliance_checked: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      last_validation_date: {
        type: Sequelize.DATE,
        allowNull: true,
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
    await queryInterface.addIndex('brand_kits', ['club_id']);
    await queryInterface.addIndex('brand_kits', ['is_active']);
    await queryInterface.addIndex('brand_kits', ['compliance_checked']);
    await queryInterface.addIndex('brand_kits', ['version']);
    await queryInterface.addIndex('brand_kits', ['created_by']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('brand_kits');
  }
};