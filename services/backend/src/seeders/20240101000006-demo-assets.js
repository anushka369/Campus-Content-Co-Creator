'use strict';

const { v4: uuidv4 } = require('uuid');

module.exports = {
  async up(queryInterface, Sequelize) {
    // Get creative packs
    const packs = await queryInterface.sequelize.query(
      'SELECT id, name FROM creative_packs ORDER BY created_at',
      { type: Sequelize.QueryTypes.SELECT }
    );

    const assets = [];

    // Generate assets for each pack
    packs.forEach((pack, packIndex) => {
      // Poster asset
      assets.push({
        id: uuidv4(),
        pack_id: pack.id,
        type: 'poster',
        name: `${pack.name} - Poster`,
        description: 'Event poster with key information and visual design',
        content_data: {
          canvas: {
            version: '5.3.0',
            objects: [
              {
                type: 'rect',
                fill: packIndex % 2 === 0 ? '#1E40AF' : '#059669',
                width: 1080,
                height: 1920,
                top: 0,
                left: 0
              },
              {
                type: 'image',
                src: `https://example.com/generated/poster-${packIndex}-bg.png`,
                width: 1080,
                height: 600,
                top: 100,
                left: 0,
                opacity: 0.3
              },
              {
                type: 'text',
                text: pack.name.replace(' - Creative Pack', ''),
                fontSize: 72,
                fontFamily: 'Inter',
                fontWeight: 'bold',
                fill: '#FFFFFF',
                top: 800,
                left: 540,
                originX: 'center',
                textAlign: 'center',
                width: 900
              },
              {
                type: 'text',
                text: 'Date • Time • Venue',
                fontSize: 32,
                fontFamily: 'Inter',
                fill: '#FFFFFF',
                top: 1100,
                left: 540,
                originX: 'center',
                textAlign: 'center'
              }
            ],
            background: '#FFFFFF'
          },
          dimensions: { width: 1080, height: 1920 },
          format: 'poster'
        },
        export_formats: ['png', 'pdf'],
        file_urls: {
          png: `https://example.com/exports/poster-${packIndex}.png`,
          pdf: `https://example.com/exports/poster-${packIndex}.pdf`
        },
        version: 1,
        status: packIndex < 4 ? 'approved' : 'draft',
        compliance_score: {
          plagiarism: { score: 0.95, passed: true },
          nsfw: { score: 0.98, passed: true },
          bias: { score: 0.92, passed: true },
          accessibility: {
            contrast_ratio: 7.5,
            has_alt_text: true,
            passed: true
          },
          overall_score: 0.95,
          passed: true
        },
        dimensions: { width: 1080, height: 1920 },
        file_size_bytes: 2500000 + packIndex * 100000,
        metadata: {
          created_by_ai: true,
          brand_kit_applied: true,
          edit_count: packIndex < 4 ? 2 : 0,
          export_count: packIndex < 4 ? 3 : 0
        },
        created_at: new Date(Date.now() - (15 - packIndex) * 24 * 60 * 60 * 1000),
        updated_at: new Date(Date.now() - (15 - packIndex) * 24 * 60 * 60 * 1000),
      });

      // Social post asset
      assets.push({
        id: uuidv4(),
        pack_id: pack.id,
        type: 'social_post',
        name: `${pack.name} - Social Post`,
        description: 'Square social media post optimized for Instagram and Facebook',
        content_data: {
          canvas: {
            version: '5.3.0',
            objects: [
              {
                type: 'rect',
                fill: packIndex % 2 === 0 ? '#1E40AF' : '#059669',
                width: 1080,
                height: 1080,
                top: 0,
                left: 0
              },
              {
                type: 'image',
                src: `https://example.com/generated/social-${packIndex}-bg.png`,
                width: 1080,
                height: 1080,
                top: 0,
                left: 0,
                opacity: 0.2
              },
              {
                type: 'text',
                text: pack.name.replace(' - Creative Pack', '').substring(0, 40),
                fontSize: 56,
                fontFamily: 'Inter',
                fontWeight: 'bold',
                fill: '#FFFFFF',
                top: 400,
                left: 540,
                originX: 'center',
                textAlign: 'center',
                width: 900
              },
              {
                type: 'text',
                text: '📅 Save the Date!',
                fontSize: 36,
                fontFamily: 'Inter',
                fill: '#FFFFFF',
                top: 650,
                left: 540,
                originX: 'center',
                textAlign: 'center'
              }
            ],
            background: '#FFFFFF'
          },
          dimensions: { width: 1080, height: 1080 },
          format: 'social_square',
          caption: `Excited to announce our upcoming event! 🎉\n\nJoin us for ${pack.name.replace(' - Creative Pack', '')}.\n\nLink in bio for more details!\n\n#CampusEvents #Stanford #StudentLife`
        },
        export_formats: ['png', 'svg'],
        file_urls: {
          png: `https://example.com/exports/social-${packIndex}.png`,
          svg: `https://example.com/exports/social-${packIndex}.svg`
        },
        version: 1,
        status: packIndex < 4 ? 'approved' : 'draft',
        compliance_score: {
          plagiarism: { score: 0.96, passed: true },
          nsfw: { score: 0.99, passed: true },
          bias: { score: 0.94, passed: true },
          accessibility: {
            contrast_ratio: 8.2,
            has_alt_text: true,
            passed: true
          },
          overall_score: 0.97,
          passed: true
        },
        dimensions: { width: 1080, height: 1080 },
        file_size_bytes: 1800000 + packIndex * 80000,
        metadata: {
          created_by_ai: true,
          brand_kit_applied: true,
          edit_count: packIndex < 4 ? 1 : 0,
          export_count: packIndex < 4 ? 5 : 0,
          platform_optimized: ['instagram', 'facebook']
        },
        created_at: new Date(Date.now() - (15 - packIndex) * 24 * 60 * 60 * 1000),
        updated_at: new Date(Date.now() - (15 - packIndex) * 24 * 60 * 60 * 1000),
      });

      // Email copy asset
      assets.push({
        id: uuidv4(),
        pack_id: pack.id,
        type: 'email_copy',
        name: `${pack.name} - Email Copy`,
        description: 'Email announcement with event details',
        content_data: {
          subject: `You're Invited: ${pack.name.replace(' - Creative Pack', '')}`,
          preview_text: 'Join us for an exciting event!',
          body_html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <h1 style="color: ${packIndex % 2 === 0 ? '#1E40AF' : '#059669'};">
                ${pack.name.replace(' - Creative Pack', '')}
              </h1>
              <p style="font-size: 16px; line-height: 1.6;">
                We're excited to invite you to our upcoming event! This is a great opportunity to connect with fellow students and participate in something amazing.
              </p>
              <div style="background: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
                <h3 style="margin-top: 0;">Event Details</h3>
                <p><strong>Date:</strong> Coming Soon</p>
                <p><strong>Time:</strong> TBA</p>
                <p><strong>Location:</strong> Campus Venue</p>
              </div>
              <a href="#" style="display: inline-block; background: ${packIndex % 2 === 0 ? '#1E40AF' : '#059669'}; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 20px 0;">
                Register Now
              </a>
              <p style="font-size: 14px; color: #6b7280; margin-top: 30px;">
                Questions? Reply to this email or contact us at events@club.stanford.edu
              </p>
            </div>
          `,
          body_text: `${pack.name.replace(' - Creative Pack', '')}\n\nWe're excited to invite you to our upcoming event!\n\nEvent Details:\nDate: Coming Soon\nTime: TBA\nLocation: Campus Venue\n\nRegister at: [Registration Link]\n\nQuestions? Contact us at events@club.stanford.edu`,
          cta_text: 'Register Now',
          cta_link: 'https://events.stanford.edu/register'
        },
        export_formats: ['json'],
        file_urls: {
          json: `https://example.com/exports/email-${packIndex}.json`
        },
        version: 1,
        status: packIndex < 4 ? 'approved' : 'draft',
        compliance_score: {
          plagiarism: { score: 0.94, passed: true },
          nsfw: { score: 1.0, passed: true },
          bias: { score: 0.96, passed: true },
          accessibility: {
            has_alt_text: true,
            semantic_html: true,
            passed: true
          },
          overall_score: 0.97,
          passed: true
        },
        dimensions: null,
        file_size_bytes: 15000 + packIndex * 1000,
        metadata: {
          created_by_ai: true,
          brand_kit_applied: true,
          edit_count: packIndex < 4 ? 1 : 0,
          send_count: packIndex < 4 ? 1 : 0
        },
        created_at: new Date(Date.now() - (15 - packIndex) * 24 * 60 * 60 * 1000),
        updated_at: new Date(Date.now() - (15 - packIndex) * 24 * 60 * 60 * 1000),
      });

      // Reel asset (for packs that requested it)
      if (packIndex === 1 || packIndex === 3 || packIndex === 5) {
        assets.push({
          id: uuidv4(),
          pack_id: pack.id,
          type: 'reel',
          name: `${pack.name} - Reel Storyboard`,
          description: 'Video reel storyboard with scene descriptions',
          content_data: {
            storyboard: [
              {
                scene: 1,
                duration: 3,
                description: 'Opening shot with event title and date',
                visual: 'Animated text reveal with background music',
                text_overlay: pack.name.replace(' - Creative Pack', ''),
                transition: 'fade'
              },
              {
                scene: 2,
                duration: 4,
                description: 'Key event highlights and features',
                visual: 'Dynamic montage of event activities',
                text_overlay: 'What to Expect',
                transition: 'slide'
              },
              {
                scene: 3,
                duration: 3,
                description: 'Call to action with registration info',
                visual: 'Animated CTA button with event details',
                text_overlay: 'Register Now!',
                transition: 'fade'
              }
            ],
            total_duration: 10,
            aspect_ratio: '9:16',
            music_suggestion: 'Upbeat, energetic background track',
            format: 'vertical_video'
          },
          export_formats: ['mp4', 'json'],
          file_urls: {
            mp4: `https://example.com/exports/reel-${packIndex}.mp4`,
            json: `https://example.com/exports/reel-${packIndex}-storyboard.json`
          },
          version: 1,
          status: packIndex < 4 ? 'approved' : 'draft',
          compliance_score: {
            plagiarism: { score: 0.93, passed: true },
            nsfw: { score: 0.99, passed: true },
            bias: { score: 0.95, passed: true },
            accessibility: {
              has_captions: true,
              audio_description: true,
              passed: true
            },
            overall_score: 0.96,
            passed: true
          },
          dimensions: { width: 1080, height: 1920 },
          file_size_bytes: 8500000 + packIndex * 500000,
          metadata: {
            created_by_ai: true,
            brand_kit_applied: true,
            edit_count: packIndex < 4 ? 2 : 0,
            export_count: packIndex < 4 ? 2 : 0,
            platform_optimized: ['instagram', 'tiktok', 'youtube_shorts']
          },
          created_at: new Date(Date.now() - (15 - packIndex) * 24 * 60 * 60 * 1000),
          updated_at: new Date(Date.now() - (15 - packIndex) * 24 * 60 * 60 * 1000),
        });
      }
    });

    await queryInterface.bulkInsert('assets', assets, {});
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('assets', null, {});
  }
};
