'use strict';

const { v4: uuidv4 } = require('uuid');

module.exports = {
  async up(queryInterface, Sequelize) {
    const clubs = [
      {
        id: uuidv4(),
        name: 'Computer Science Society',
        description: 'A community for computer science students to learn, collaborate, and innovate together.',
        university: 'Stanford University',
        category: 'Academic',
        logo_url: 'https://example.com/logos/cs-society.png',
        website_url: 'https://cs-society.stanford.edu',
        contact_email: 'contact@cs-society.stanford.edu',
        is_active: true,
        settings: {
          allow_public_events: true,
          default_event_capacity: 100,
          notification_preferences: {
            email: true,
            push: true
          }
        },
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        name: 'Drama Club',
        description: 'Bringing theatrical excellence to campus through performances, workshops, and community engagement.',
        university: 'Stanford University',
        category: 'Arts & Culture',
        logo_url: 'https://example.com/logos/drama-club.png',
        website_url: 'https://drama.stanford.edu',
        contact_email: 'info@drama.stanford.edu',
        is_active: true,
        settings: {
          allow_public_events: true,
          default_event_capacity: 200,
          notification_preferences: {
            email: true,
            push: false
          }
        },
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        name: 'Environmental Action Group',
        description: 'Dedicated to promoting sustainability and environmental awareness on campus and beyond.',
        university: 'Stanford University',
        category: 'Environmental',
        logo_url: 'https://example.com/logos/env-action.png',
        website_url: 'https://envaction.stanford.edu',
        contact_email: 'green@stanford.edu',
        is_active: true,
        settings: {
          allow_public_events: true,
          default_event_capacity: 50,
          notification_preferences: {
            email: true,
            push: true
          }
        },
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        name: 'Business Innovation Society',
        description: 'Fostering entrepreneurship and business acumen among students through networking and workshops.',
        university: 'Stanford University',
        category: 'Business',
        logo_url: 'https://example.com/logos/biz-innovation.png',
        website_url: 'https://bizinnovation.stanford.edu',
        contact_email: 'contact@bizinnovation.stanford.edu',
        is_active: true,
        settings: {
          allow_public_events: false,
          default_event_capacity: 75,
          notification_preferences: {
            email: true,
            push: true
          }
        },
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        name: 'Photography Club',
        description: 'Capturing moments and developing photography skills through workshops, photo walks, and exhibitions.',
        university: 'Stanford University',
        category: 'Arts & Culture',
        logo_url: 'https://example.com/logos/photo-club.png',
        website_url: 'https://photo.stanford.edu',
        contact_email: 'snap@stanford.edu',
        is_active: true,
        settings: {
          allow_public_events: true,
          default_event_capacity: 40,
          notification_preferences: {
            email: true,
            push: true
          }
        },
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        name: 'International Students Association',
        description: 'Building a welcoming community for international students through cultural events and support programs.',
        university: 'Stanford University',
        category: 'Cultural',
        logo_url: 'https://example.com/logos/isa.png',
        website_url: 'https://isa.stanford.edu',
        contact_email: 'hello@isa.stanford.edu',
        is_active: true,
        settings: {
          allow_public_events: true,
          default_event_capacity: 150,
          notification_preferences: {
            email: true,
            push: true
          }
        },
        created_at: new Date(),
        updated_at: new Date(),
      }
    ];

    await queryInterface.bulkInsert('clubs', clubs, {});
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('clubs', null, {});
  }
};