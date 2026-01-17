'use strict';

const { v4: uuidv4 } = require('uuid');

module.exports = {
  async up(queryInterface, Sequelize) {
    // Get completed content briefs
    const briefs = await queryInterface.sequelize.query(
      'SELECT id, title FROM content_briefs WHERE status = \'completed\' ORDER BY created_at',
      { type: Sequelize.QueryTypes.SELECT }
    );

    const creativePacks = briefs.map((brief, index) => ({
      id: uuidv4(),
      brief_id: brief.id,
      name: `${brief.title} - Creative Pack`,
      description: `Complete creative assets generated for ${brief.title}`,
      generation_metadata: {
        generation_started: new Date(Date.now() - (15 - index) * 24 * 60 * 60 * 1000).toISOString(),
        generation_completed: new Date(Date.now() - (15 - index) * 24 * 60 * 60 * 1000 + 5000).toISOString(),
        total_generation_time_ms: 5000 + index * 200,
        ai_models_used: {
          text: 'gpt-4-turbo',
          image: index % 2 === 0 ? 'dall-e-3' : 'stable-diffusion-xl'
        },
        brand_kit_applied: true,
        compliance_checked: true
      },
      status: 'completed',
      total_assets: index < 3 ? 3 : 4, // First 3 packs have 3 assets, rest have 4
      completed_assets: index < 3 ? 3 : 4,
      created_at: new Date(Date.now() - (15 - index) * 24 * 60 * 60 * 1000),
      updated_at: new Date(Date.now() - (15 - index) * 24 * 60 * 60 * 1000),
    }));

    await queryInterface.bulkInsert('creative_packs', creativePacks, {});
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('creative_packs', null, {});
  }
};
