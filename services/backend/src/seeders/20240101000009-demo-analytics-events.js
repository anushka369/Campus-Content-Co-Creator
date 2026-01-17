'use strict';

const { v4: uuidv4 } = require('uuid');

module.exports = {
  async up(queryInterface, Sequelize) {
    // Get assets, users, and clubs
    const assets = await queryInterface.sequelize.query(
      'SELECT id FROM assets WHERE status = \'approved\' ORDER BY created_at LIMIT 10',
      { type: Sequelize.QueryTypes.SELECT }
    );

    const users = await queryInterface.sequelize.query(
      'SELECT id, club_id FROM users ORDER BY created_at',
      { type: Sequelize.QueryTypes.SELECT }
    );

    const clubs = await queryInterface.sequelize.query(
      'SELECT id FROM clubs ORDER BY created_at',
      { type: Sequelize.QueryTypes.SELECT }
    );

    const analyticsEvents = [];

    // Generate analytics events for approved assets
    assets.forEach((asset, assetIndex) => {
      const assetAge = (10 - assetIndex) * 24 * 60 * 60 * 1000; // Days ago in milliseconds

      // View events (multiple views per asset)
      const viewCount = 50 + Math.floor(Math.random() * 150);
      for (let i = 0; i < viewCount; i++) {
        const randomUser = users[Math.floor(Math.random() * users.length)];
        const viewTime = Date.now() - assetAge + Math.floor(Math.random() * assetAge);
        
        analyticsEvents.push({
          id: uuidv4(),
          asset_id: asset.id,
          event_type: 'view',
          user_id: Math.random() > 0.3 ? randomUser.id : null, // 30% anonymous views
          club_id: randomUser.club_id,
          event_id: null,
          metadata: {
            source: Math.random() > 0.5 ? 'web' : 'mobile',
            duration_seconds: Math.floor(Math.random() * 120) + 10,
            referrer: ['direct', 'social_media', 'email', 'search'][Math.floor(Math.random() * 4)]
          },
          ip_address: `192.168.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
          user_agent: 'Mozilla/5.0 (compatible; Analytics/1.0)',
          created_at: new Date(viewTime),
        });
      }

      // Click events (fewer than views)
      const clickCount = Math.floor(viewCount * 0.3);
      for (let i = 0; i < clickCount; i++) {
        const randomUser = users[Math.floor(Math.random() * users.length)];
        const clickTime = Date.now() - assetAge + Math.floor(Math.random() * assetAge);
        
        analyticsEvents.push({
          id: uuidv4(),
          asset_id: asset.id,
          event_type: 'click',
          user_id: randomUser.id,
          club_id: randomUser.club_id,
          event_id: null,
          metadata: {
            element: ['cta_button', 'registration_link', 'learn_more'][Math.floor(Math.random() * 3)],
            source: Math.random() > 0.5 ? 'web' : 'mobile'
          },
          ip_address: `192.168.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
          user_agent: 'Mozilla/5.0 (compatible; Analytics/1.0)',
          created_at: new Date(clickTime),
        });
      }

      // Export events
      const exportCount = 3 + Math.floor(Math.random() * 5);
      for (let i = 0; i < exportCount; i++) {
        const randomUser = users[Math.floor(Math.random() * users.length)];
        const exportTime = Date.now() - assetAge + Math.floor(Math.random() * assetAge);
        
        analyticsEvents.push({
          id: uuidv4(),
          asset_id: asset.id,
          event_type: 'export',
          user_id: randomUser.id,
          club_id: randomUser.club_id,
          event_id: null,
          metadata: {
            format: ['png', 'pdf', 'svg'][Math.floor(Math.random() * 3)],
            quality: 'high',
            dimensions: { width: 1080, height: 1920 }
          },
          ip_address: `192.168.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
          user_agent: 'Mozilla/5.0 (compatible; Analytics/1.0)',
          created_at: new Date(exportTime),
        });
      }

      // Share events
      const shareCount = Math.floor(viewCount * 0.15);
      for (let i = 0; i < shareCount; i++) {
        const randomUser = users[Math.floor(Math.random() * users.length)];
        const shareTime = Date.now() - assetAge + Math.floor(Math.random() * assetAge);
        
        analyticsEvents.push({
          id: uuidv4(),
          asset_id: asset.id,
          event_type: 'share',
          user_id: randomUser.id,
          club_id: randomUser.club_id,
          event_id: null,
          metadata: {
            platform: ['facebook', 'twitter', 'instagram', 'email', 'whatsapp'][Math.floor(Math.random() * 5)],
            method: 'share_button'
          },
          ip_address: `192.168.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
          user_agent: 'Mozilla/5.0 (compatible; Analytics/1.0)',
          created_at: new Date(shareTime),
        });
      }

      // Edit events
      const editCount = 2 + Math.floor(Math.random() * 4);
      for (let i = 0; i < editCount; i++) {
        const randomUser = users.filter(u => u.role === 'Student_Designer' || u.role === 'Student_Organizer')[Math.floor(Math.random() * 2)] || users[0];
        const editTime = Date.now() - assetAge + Math.floor(Math.random() * assetAge);
        
        analyticsEvents.push({
          id: uuidv4(),
          asset_id: asset.id,
          event_type: 'edit',
          user_id: randomUser.id,
          club_id: randomUser.club_id,
          event_id: null,
          metadata: {
            changes: ['text', 'color', 'layout', 'image'][Math.floor(Math.random() * 4)],
            duration_seconds: Math.floor(Math.random() * 600) + 60
          },
          ip_address: `192.168.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
          user_agent: 'Mozilla/5.0 (compatible; Analytics/1.0)',
          created_at: new Date(editTime),
        });
      }

      // Reuse events (asset used for different events)
      if (assetIndex < 5) { // Only first few assets have reuse
        const reuseCount = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < reuseCount; i++) {
          const randomUser = users[Math.floor(Math.random() * users.length)];
          const reuseTime = Date.now() - assetAge + Math.floor(Math.random() * assetAge);
          
          analyticsEvents.push({
            id: uuidv4(),
            asset_id: asset.id,
            event_type: 'reuse',
            user_id: randomUser.id,
            club_id: randomUser.club_id,
            event_id: `event_${uuidv4().substring(0, 8)}`,
            metadata: {
              original_event: 'Original Event Name',
              new_event: `Reused Event ${i + 1}`,
              modifications: ['date_updated', 'venue_changed']
            },
            ip_address: `192.168.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
            user_agent: 'Mozilla/5.0 (compatible; Analytics/1.0)',
            created_at: new Date(reuseTime),
          });
        }
      }
    });

    if (analyticsEvents.length > 0) {
      // Insert in batches to avoid overwhelming the database
      const batchSize = 500;
      for (let i = 0; i < analyticsEvents.length; i += batchSize) {
        const batch = analyticsEvents.slice(i, i + batchSize);
        await queryInterface.bulkInsert('analytics_events', batch, {});
      }
    }
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('analytics_events', null, {});
  }
};
