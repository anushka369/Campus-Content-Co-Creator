'use strict';

const { v4: uuidv4 } = require('uuid');

module.exports = {
  async up(queryInterface, Sequelize) {
    // Get users, assets, and comments
    const users = await queryInterface.sequelize.query(
      'SELECT id, role FROM users ORDER BY created_at',
      { type: Sequelize.QueryTypes.SELECT }
    );

    const assets = await queryInterface.sequelize.query(
      'SELECT id FROM assets ORDER BY created_at LIMIT 10',
      { type: Sequelize.QueryTypes.SELECT }
    );

    const comments = await queryInterface.sequelize.query(
      'SELECT id, user_id FROM comments ORDER BY created_at LIMIT 5',
      { type: Sequelize.QueryTypes.SELECT }
    );

    const notifications = [];

    // Content ready for review notifications
    const approvers = users.filter(u => u.role === 'Viewer_Approver');
    if (approvers.length > 0 && assets.length > 0) {
      notifications.push({
        id: uuidv4(),
        user_id: approvers[0].id,
        type: 'content_ready_for_review',
        title: 'New Content Ready for Review',
        message: 'A new poster for "Hackathon 2024" is ready for your review.',
        related_id: assets[0].id,
        related_type: 'asset',
        read: true,
        created_at: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
        updated_at: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
      });

      if (assets.length > 1) {
        notifications.push({
          id: uuidv4(),
          user_id: approvers[0].id,
          type: 'content_ready_for_review',
          title: 'New Content Ready for Review',
          message: 'A social post for "Spring Musical" is ready for your review.',
          related_id: assets[1].id,
          related_type: 'asset',
          read: false,
          created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
          updated_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        });
      }
    }

    // Content approved notifications
    const organizers = users.filter(u => u.role === 'Student_Organizer');
    if (organizers.length > 0 && assets.length > 0) {
      notifications.push({
        id: uuidv4(),
        user_id: organizers[0].id,
        type: 'content_approved',
        title: 'Content Approved!',
        message: 'Your poster for "Hackathon 2024" has been approved and is ready to publish.',
        related_id: assets[0].id,
        related_type: 'asset',
        read: true,
        created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
        updated_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      });

      if (organizers.length > 1 && assets.length > 2) {
        notifications.push({
          id: uuidv4(),
          user_id: organizers[1].id,
          type: 'content_approved',
          title: 'Content Approved!',
          message: 'Your content for "Campus Cleanup Day" has been approved.',
          related_id: assets[2].id,
          related_type: 'asset',
          read: true,
          created_at: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
          updated_at: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
        });
      }
    }

    // Comment notifications
    if (comments.length > 0) {
      const designers = users.filter(u => u.role === 'Student_Designer');
      if (designers.length > 0) {
        notifications.push({
          id: uuidv4(),
          user_id: designers[0].id,
          type: 'comment_added',
          title: 'New Comment on Your Design',
          message: 'Someone commented on your poster design.',
          related_id: comments[0].id,
          related_type: 'comment',
          read: true,
          created_at: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
          updated_at: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
        });
      }

      if (comments.length > 1 && organizers.length > 0) {
        notifications.push({
          id: uuidv4(),
          user_id: organizers[0].id,
          type: 'comment_reply',
          title: 'Reply to Your Comment',
          message: 'Someone replied to your comment.',
          related_id: comments[1].id,
          related_type: 'comment',
          read: false,
          created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000 + 3600000),
          updated_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000 + 3600000),
        });
      }
    }

    // Brand kit updated notification
    const admins = users.filter(u => u.role === 'Club_Admin');
    if (admins.length > 0) {
      const clubMembers = users.filter(u => u.club_id === admins[0].club_id);
      clubMembers.forEach(member => {
        if (member.id !== admins[0].id) {
          notifications.push({
            id: uuidv4(),
            user_id: member.id,
            type: 'brand_kit_updated',
            title: 'Brand Kit Updated',
            message: 'Your club\'s brand kit has been updated. Future content will use the new branding.',
            related_id: admins[0].club_id,
            related_type: 'brand_kit',
            read: false,
            created_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
            updated_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
          });
        }
      });
    }

    // Content rejected notification (example)
    if (organizers.length > 2 && assets.length > 3) {
      notifications.push({
        id: uuidv4(),
        user_id: organizers[2].id,
        type: 'content_rejected',
        title: 'Content Needs Revision',
        message: 'Your content has been returned with feedback. Please review the comments and make the requested changes.',
        related_id: assets[3].id,
        related_type: 'asset',
        read: false,
        created_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        updated_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      });
    }

    // Recent unread notifications
    if (designers.length > 0 && assets.length > 4) {
      notifications.push({
        id: uuidv4(),
        user_id: designers[0].id,
        type: 'content_ready_for_review',
        title: 'Review Requested',
        message: 'Your design expertise is needed for a new content piece.',
        related_id: assets[4].id,
        related_type: 'asset',
        read: false,
        created_at: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
        updated_at: new Date(Date.now() - 2 * 60 * 60 * 1000),
      });
    }

    if (notifications.length > 0) {
      await queryInterface.bulkInsert('notifications', notifications, {});
    }
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('notifications', null, {});
  }
};
