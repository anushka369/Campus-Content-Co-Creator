'use strict';

const { v4: uuidv4 } = require('uuid');

module.exports = {
  async up(queryInterface, Sequelize) {
    // First, get club IDs from the database
    const clubs = await queryInterface.sequelize.query(
      'SELECT id FROM clubs ORDER BY created_at LIMIT 6',
      { type: Sequelize.QueryTypes.SELECT }
    );

    const users = [
      {
        id: uuidv4(),
        email: 'alice.chen@stanford.edu',
        name: 'Alice Chen',
        avatar_url: 'https://example.com/avatars/alice.jpg',
        role: 'Club_Admin',
        club_id: clubs[0]?.id,
        is_active: true,
        last_login: new Date(),
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        email: 'bob.martinez@stanford.edu',
        name: 'Bob Martinez',
        avatar_url: 'https://example.com/avatars/bob.jpg',
        role: 'Student_Designer',
        club_id: clubs[0]?.id,
        is_active: true,
        last_login: new Date(Date.now() - 86400000), // 1 day ago
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        email: 'carol.johnson@stanford.edu',
        name: 'Carol Johnson',
        avatar_url: 'https://example.com/avatars/carol.jpg',
        role: 'Student_Organizer',
        club_id: clubs[1]?.id,
        is_active: true,
        last_login: new Date(Date.now() - 3600000), // 1 hour ago
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        email: 'david.kim@stanford.edu',
        name: 'David Kim',
        avatar_url: 'https://example.com/avatars/david.jpg',
        role: 'Viewer_Approver',
        club_id: clubs[1]?.id,
        is_active: true,
        last_login: new Date(Date.now() - 7200000), // 2 hours ago
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        email: 'emma.wilson@stanford.edu',
        name: 'Emma Wilson',
        avatar_url: 'https://example.com/avatars/emma.jpg',
        role: 'Club_Admin',
        club_id: clubs[2]?.id,
        is_active: true,
        last_login: new Date(),
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        email: 'frank.garcia@stanford.edu',
        name: 'Frank Garcia',
        avatar_url: 'https://example.com/avatars/frank.jpg',
        role: 'Student_Organizer',
        club_id: clubs[3]?.id,
        is_active: true,
        last_login: new Date(Date.now() - 1800000), // 30 minutes ago
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        email: 'grace.lee@stanford.edu',
        name: 'Grace Lee',
        avatar_url: 'https://example.com/avatars/grace.jpg',
        role: 'Student_Designer',
        club_id: clubs[4]?.id,
        is_active: true,
        last_login: new Date(Date.now() - 5400000), // 1.5 hours ago
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        email: 'henry.patel@stanford.edu',
        name: 'Henry Patel',
        avatar_url: 'https://example.com/avatars/henry.jpg',
        role: 'Viewer_Approver',
        club_id: clubs[4]?.id,
        is_active: true,
        last_login: new Date(Date.now() - 10800000), // 3 hours ago
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        email: 'isabel.rodriguez@stanford.edu',
        name: 'Isabel Rodriguez',
        avatar_url: 'https://example.com/avatars/isabel.jpg',
        role: 'Club_Admin',
        club_id: clubs[5]?.id,
        is_active: true,
        last_login: new Date(),
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        email: 'jack.thompson@stanford.edu',
        name: 'Jack Thompson',
        avatar_url: 'https://example.com/avatars/jack.jpg',
        role: 'Student_Organizer',
        club_id: clubs[5]?.id,
        is_active: true,
        last_login: new Date(Date.now() - 14400000), // 4 hours ago
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        email: 'kate.nguyen@stanford.edu',
        name: 'Kate Nguyen',
        avatar_url: 'https://example.com/avatars/kate.jpg',
        role: 'Student_Designer',
        club_id: clubs[2]?.id,
        is_active: true,
        last_login: new Date(Date.now() - 21600000), // 6 hours ago
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        email: 'liam.brown@stanford.edu',
        name: 'Liam Brown',
        avatar_url: 'https://example.com/avatars/liam.jpg',
        role: 'Viewer_Approver',
        club_id: clubs[3]?.id,
        is_active: true,
        last_login: new Date(Date.now() - 28800000), // 8 hours ago
        created_at: new Date(),
        updated_at: new Date(),
      }
    ];

    await queryInterface.bulkInsert('users', users, {});
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('users', null, {});
  }
};