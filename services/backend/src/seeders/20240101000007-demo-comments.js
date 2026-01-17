'use strict';

const { v4: uuidv4 } = require('uuid');

module.exports = {
  async up(queryInterface, Sequelize) {
    // Get assets and users
    const assets = await queryInterface.sequelize.query(
      'SELECT id FROM assets WHERE status IN (\'approved\', \'in_review\') ORDER BY created_at LIMIT 10',
      { type: Sequelize.QueryTypes.SELECT }
    );

    const users = await queryInterface.sequelize.query(
      'SELECT id, role FROM users ORDER BY created_at',
      { type: Sequelize.QueryTypes.SELECT }
    );

    const comments = [];

    // Add comments to first few assets
    if (assets.length > 0 && users.length > 0) {
      // Comment thread on first asset
      const comment1 = {
        id: uuidv4(),
        asset_id: assets[0].id,
        user_id: users.find(u => u.role === 'Viewer_Approver')?.id || users[0].id,
        parent_comment_id: null,
        element_id: 'text_heading_001',
        element_type: 'text',
        content: 'The heading looks great! Could we make the font size slightly larger for better readability?',
        position_x: 540,
        position_y: 800,
        status: 'active',
        created_at: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
        updated_at: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
      };
      comments.push(comment1);

      // Reply to first comment
      comments.push({
        id: uuidv4(),
        asset_id: assets[0].id,
        user_id: users.find(u => u.role === 'Student_Designer')?.id || users[1].id,
        parent_comment_id: comment1.id,
        element_id: 'text_heading_001',
        element_type: 'text',
        content: 'Good catch! I\'ll increase it to 80px. Thanks for the feedback!',
        position_x: null,
        position_y: null,
        status: 'resolved',
        created_at: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000 + 3600000),
        updated_at: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000 + 3600000),
      });

      // Comment on second asset
      if (assets.length > 1) {
        comments.push({
          id: uuidv4(),
          asset_id: assets[1].id,
          user_id: users.find(u => u.role === 'Club_Admin')?.id || users[0].id,
          parent_comment_id: null,
          element_id: 'image_background_001',
          element_type: 'image',
          content: 'Love the color scheme! This really captures our brand identity.',
          position_x: 540,
          position_y: 400,
          status: 'active',
          created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
          updated_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
        });
      }

      // Comment on third asset
      if (assets.length > 2) {
        const comment4 = {
          id: uuidv4(),
          asset_id: assets[2].id,
          user_id: users.find(u => u.role === 'Viewer_Approver')?.id || users[3].id,
          parent_comment_id: null,
          element_id: null,
          element_type: null,
          content: 'Overall looks good, but we need to add the sponsor logos at the bottom.',
          position_x: null,
          position_y: null,
          status: 'active',
          created_at: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
          updated_at: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
        };
        comments.push(comment4);

        // Reply
        comments.push({
          id: uuidv4(),
          asset_id: assets[2].id,
          user_id: users.find(u => u.role === 'Student_Organizer')?.id || users[2].id,
          parent_comment_id: comment4.id,
          element_id: null,
          element_type: null,
          content: 'On it! I\'ll add them in the next version.',
          position_x: null,
          position_y: null,
          status: 'active',
          created_at: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000 + 1800000),
          updated_at: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000 + 1800000),
        });
      }

      // Comment on fourth asset
      if (assets.length > 3) {
        comments.push({
          id: uuidv4(),
          asset_id: assets[3].id,
          user_id: users.find(u => u.role === 'Student_Designer')?.id || users[1].id,
          parent_comment_id: null,
          element_id: 'text_date_001',
          element_type: 'text',
          content: 'The date format should be "April 10, 2024" instead of "04/10/2024" for clarity.',
          position_x: 540,
          position_y: 1100,
          status: 'resolved',
          created_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
          updated_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
        });
      }

      // Comment on fifth asset
      if (assets.length > 4) {
        comments.push({
          id: uuidv4(),
          asset_id: assets[4].id,
          user_id: users.find(u => u.role === 'Club_Admin')?.id || users[4].id,
          parent_comment_id: null,
          element_id: null,
          element_type: null,
          content: 'Perfect! This is ready for approval. Great work team!',
          position_x: null,
          position_y: null,
          status: 'active',
          created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
          updated_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        });
      }

      // Accessibility comment
      if (assets.length > 5) {
        comments.push({
          id: uuidv4(),
          asset_id: assets[5].id,
          user_id: users.find(u => u.role === 'Viewer_Approver')?.id || users[3].id,
          parent_comment_id: null,
          element_id: 'text_body_001',
          element_type: 'text',
          content: 'The contrast ratio between the text and background is a bit low. Can we darken the text or lighten the background?',
          position_x: 540,
          position_y: 650,
          status: 'active',
          created_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
          updated_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        });
      }
    }

    if (comments.length > 0) {
      await queryInterface.bulkInsert('comments', comments, {});
    }
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('comments', null, {});
  }
};
