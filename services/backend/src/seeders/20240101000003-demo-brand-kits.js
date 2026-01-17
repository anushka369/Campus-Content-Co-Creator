'use strict';

const { v4: uuidv4 } = require('uuid');

module.exports = {
  async up(queryInterface, Sequelize) {
    // Get club and user IDs
    const clubs = await queryInterface.sequelize.query(
      'SELECT id FROM clubs ORDER BY created_at LIMIT 6',
      { type: Sequelize.QueryTypes.SELECT }
    );

    const users = await queryInterface.sequelize.query(
      'SELECT id FROM users WHERE role = \'Club_Admin\' ORDER BY created_at',
      { type: Sequelize.QueryTypes.SELECT }
    );

    const brandKits = [
      {
        id: uuidv4(),
        club_id: clubs[0]?.id,
        name: 'CS Society Brand Kit 2024',
        version: 1,
        logos: [
          {
            id: 'logo_primary_001',
            name: 'Primary Logo',
            url: 'https://example.com/brand-kits/cs-society/logo-primary.svg',
            format: 'svg',
            usage: 'primary',
            dimensions: { width: 200, height: 80 }
          },
          {
            id: 'logo_icon_001',
            name: 'Icon Logo',
            url: 'https://example.com/brand-kits/cs-society/logo-icon.svg',
            format: 'svg',
            usage: 'icon',
            dimensions: { width: 64, height: 64 }
          }
        ],
        color_palette: [
          {
            name: 'Primary Blue',
            hex: '#1E40AF',
            rgb: { r: 30, g: 64, b: 175 },
            usage: 'primary',
            accessibility_notes: 'WCAG AA compliant for text on white background'
          },
          {
            name: 'Secondary Gray',
            hex: '#6B7280',
            rgb: { r: 107, g: 114, b: 128 },
            usage: 'secondary'
          },
          {
            name: 'Accent Orange',
            hex: '#F59E0B',
            rgb: { r: 245, g: 158, b: 11 },
            usage: 'accent'
          }
        ],
        typography: {
          primary_font: {
            name: 'Inter',
            family: 'Inter, sans-serif',
            weights: [400, 500, 600, 700],
            fallbacks: ['Arial', 'Helvetica', 'sans-serif']
          },
          secondary_font: {
            name: 'JetBrains Mono',
            family: 'JetBrains Mono, monospace',
            weights: [400, 500],
            fallbacks: ['Courier New', 'monospace']
          },
          heading_styles: {
            h1: { size: '2.5rem', weight: 700, lineHeight: 1.2 },
            h2: { size: '2rem', weight: 600, lineHeight: 1.3 },
            h3: { size: '1.5rem', weight: 600, lineHeight: 1.4 }
          },
          body_styles: {
            regular: { size: '1rem', weight: 400, lineHeight: 1.6 },
            small: { size: '0.875rem', weight: 400, lineHeight: 1.5 }
          }
        },
        tone_guidelines: 'Professional yet approachable. Use technical language when appropriate but ensure accessibility for all skill levels. Emphasize innovation, collaboration, and learning.',
        usage_rules: 'Logo must have minimum 20px clear space on all sides. Primary blue should be used for headings and key elements. Maintain high contrast ratios for accessibility.',
        brand_voice: 'Knowledgeable, inclusive, forward-thinking',
        do_and_donts: {
          dos: [
            'Use consistent spacing and alignment',
            'Maintain brand colors in all materials',
            'Include accessibility considerations'
          ],
          donts: [
            'Stretch or distort the logo',
            'Use colors outside the approved palette',
            'Use low contrast color combinations'
          ]
        },
        is_active: true,
        compliance_checked: true,
        last_validation_date: new Date(),
        created_by: users[0]?.id,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        club_id: clubs[1]?.id,
        name: 'Drama Club Brand Kit',
        version: 1,
        logos: [
          {
            id: 'logo_primary_003',
            name: 'Primary Logo',
            url: 'https://example.com/brand-kits/drama-club/logo-primary.svg',
            format: 'svg',
            usage: 'primary',
            dimensions: { width: 220, height: 100 }
          },
          {
            id: 'logo_wordmark_003',
            name: 'Wordmark',
            url: 'https://example.com/brand-kits/drama-club/wordmark.svg',
            format: 'svg',
            usage: 'wordmark',
            dimensions: { width: 300, height: 60 }
          }
        ],
        color_palette: [
          {
            name: 'Theater Red',
            hex: '#DC2626',
            rgb: { r: 220, g: 38, b: 38 },
            usage: 'primary'
          },
          {
            name: 'Velvet Purple',
            hex: '#7C3AED',
            rgb: { r: 124, g: 58, b: 237 },
            usage: 'secondary'
          },
          {
            name: 'Gold Accent',
            hex: '#FBBF24',
            rgb: { r: 251, g: 191, b: 36 },
            usage: 'accent'
          },
          {
            name: 'Deep Black',
            hex: '#1F2937',
            rgb: { r: 31, g: 41, b: 55 },
            usage: 'text'
          }
        ],
        typography: {
          primary_font: {
            name: 'Playfair Display',
            family: 'Playfair Display, serif',
            weights: [400, 600, 700],
            fallbacks: ['Georgia', 'serif']
          },
          secondary_font: {
            name: 'Lato',
            family: 'Lato, sans-serif',
            weights: [400, 700],
            fallbacks: ['Arial', 'sans-serif']
          },
          heading_styles: {
            h1: { size: '3rem', weight: 700, lineHeight: 1.1 },
            h2: { size: '2.25rem', weight: 600, lineHeight: 1.2 }
          },
          body_styles: {
            regular: { size: '1.125rem', weight: 400, lineHeight: 1.7 }
          }
        },
        tone_guidelines: 'Dramatic and expressive while maintaining professionalism. Evoke emotion and excitement about theatrical arts. Use theatrical terminology appropriately.',
        usage_rules: 'Logo should be prominently displayed. Red and purple create dramatic contrast. Gold accents for special emphasis only.',
        brand_voice: 'Passionate, artistic, engaging',
        do_and_donts: {
          dos: [
            'Use dramatic imagery and bold typography',
            'Emphasize emotional connection',
            'Include performance dates prominently'
          ],
          donts: [
            'Use muted or dull colors',
            'Overcrowd designs',
            'Minimize the theatrical aesthetic'
          ]
        },
        is_active: true,
        compliance_checked: true,
        last_validation_date: new Date(),
        created_by: users[2]?.id,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        club_id: clubs[2]?.id,
        name: 'Environmental Action Brand Kit',
        version: 1,
        logos: [
          {
            id: 'logo_primary_002',
            name: 'Primary Logo',
            url: 'https://example.com/brand-kits/env-action/logo-primary.svg',
            format: 'svg',
            usage: 'primary',
            dimensions: { width: 180, height: 90 }
          }
        ],
        color_palette: [
          {
            name: 'Forest Green',
            hex: '#059669',
            rgb: { r: 5, g: 150, b: 105 },
            usage: 'primary'
          },
          {
            name: 'Earth Brown',
            hex: '#92400E',
            rgb: { r: 146, g: 64, b: 14 },
            usage: 'secondary'
          },
          {
            name: 'Sky Blue',
            hex: '#0EA5E9',
            rgb: { r: 14, g: 165, b: 233 },
            usage: 'accent'
          }
        ],
        typography: {
          primary_font: {
            name: 'Nunito',
            family: 'Nunito, sans-serif',
            weights: [400, 600, 700],
            fallbacks: ['Arial', 'sans-serif']
          },
          heading_styles: {
            h1: { size: '2.25rem', weight: 700, lineHeight: 1.2 },
            h2: { size: '1.875rem', weight: 600, lineHeight: 1.3 }
          },
          body_styles: {
            regular: { size: '1rem', weight: 400, lineHeight: 1.6 }
          }
        },
        tone_guidelines: 'Passionate about environmental issues while remaining hopeful and action-oriented. Use inclusive language that welcomes all levels of environmental engagement.',
        usage_rules: 'Emphasize natural imagery and earth tones. Ensure all materials reflect sustainability values.',
        brand_voice: 'Passionate, hopeful, action-oriented',
        is_active: true,
        compliance_checked: true,
        last_validation_date: new Date(),
        created_by: users[4]?.id,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        club_id: clubs[3]?.id,
        name: 'Business Innovation Society Brand Kit',
        version: 1,
        logos: [
          {
            id: 'logo_primary_004',
            name: 'Primary Logo',
            url: 'https://example.com/brand-kits/biz-innovation/logo-primary.svg',
            format: 'svg',
            usage: 'primary',
            dimensions: { width: 240, height: 80 }
          },
          {
            id: 'logo_minimal_004',
            name: 'Minimal Logo',
            url: 'https://example.com/brand-kits/biz-innovation/logo-minimal.svg',
            format: 'svg',
            usage: 'minimal',
            dimensions: { width: 60, height: 60 }
          }
        ],
        color_palette: [
          {
            name: 'Corporate Navy',
            hex: '#1E3A8A',
            rgb: { r: 30, g: 58, b: 138 },
            usage: 'primary'
          },
          {
            name: 'Success Green',
            hex: '#10B981',
            rgb: { r: 16, g: 185, b: 129 },
            usage: 'accent'
          },
          {
            name: 'Neutral Gray',
            hex: '#9CA3AF',
            rgb: { r: 156, g: 163, b: 175 },
            usage: 'secondary'
          }
        ],
        typography: {
          primary_font: {
            name: 'Montserrat',
            family: 'Montserrat, sans-serif',
            weights: [400, 500, 600, 700],
            fallbacks: ['Arial', 'sans-serif']
          },
          heading_styles: {
            h1: { size: '2.5rem', weight: 700, lineHeight: 1.2 },
            h2: { size: '2rem', weight: 600, lineHeight: 1.3 }
          },
          body_styles: {
            regular: { size: '1rem', weight: 400, lineHeight: 1.6 }
          }
        },
        tone_guidelines: 'Professional and ambitious. Focus on innovation, growth, and entrepreneurial spirit. Use business terminology appropriately.',
        usage_rules: 'Maintain clean, professional layouts. Navy blue for authority, green for growth and success.',
        brand_voice: 'Professional, ambitious, innovative',
        is_active: true,
        compliance_checked: true,
        last_validation_date: new Date(),
        created_by: users[5]?.id,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        club_id: clubs[4]?.id,
        name: 'Photography Club Brand Kit',
        version: 1,
        logos: [
          {
            id: 'logo_primary_005',
            name: 'Primary Logo',
            url: 'https://example.com/brand-kits/photo-club/logo-primary.svg',
            format: 'svg',
            usage: 'primary',
            dimensions: { width: 200, height: 85 }
          }
        ],
        color_palette: [
          {
            name: 'Lens Black',
            hex: '#111827',
            rgb: { r: 17, g: 24, b: 39 },
            usage: 'primary'
          },
          {
            name: 'Aperture Orange',
            hex: '#F97316',
            rgb: { r: 249, g: 115, b: 22 },
            usage: 'accent'
          },
          {
            name: 'Silver Gray',
            hex: '#D1D5DB',
            rgb: { r: 209, g: 213, b: 219 },
            usage: 'secondary'
          }
        ],
        typography: {
          primary_font: {
            name: 'Roboto',
            family: 'Roboto, sans-serif',
            weights: [300, 400, 500, 700],
            fallbacks: ['Arial', 'sans-serif']
          },
          heading_styles: {
            h1: { size: '2.25rem', weight: 700, lineHeight: 1.2 },
            h2: { size: '1.875rem', weight: 500, lineHeight: 1.3 }
          },
          body_styles: {
            regular: { size: '1rem', weight: 400, lineHeight: 1.6 }
          }
        },
        tone_guidelines: 'Creative and technical. Balance artistic expression with technical photography knowledge. Welcoming to all skill levels.',
        usage_rules: 'Use high-quality imagery. Black and orange create strong visual contrast. Emphasize visual storytelling.',
        brand_voice: 'Creative, technical, welcoming',
        is_active: true,
        compliance_checked: true,
        last_validation_date: new Date(),
        created_by: users[6]?.id,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        club_id: clubs[5]?.id,
        name: 'International Students Association Brand Kit',
        version: 1,
        logos: [
          {
            id: 'logo_primary_006',
            name: 'Primary Logo',
            url: 'https://example.com/brand-kits/isa/logo-primary.svg',
            format: 'svg',
            usage: 'primary',
            dimensions: { width: 210, height: 95 }
          },
          {
            id: 'logo_globe_006',
            name: 'Globe Icon',
            url: 'https://example.com/brand-kits/isa/globe-icon.svg',
            format: 'svg',
            usage: 'icon',
            dimensions: { width: 70, height: 70 }
          }
        ],
        color_palette: [
          {
            name: 'Global Blue',
            hex: '#2563EB',
            rgb: { r: 37, g: 99, b: 235 },
            usage: 'primary'
          },
          {
            name: 'Unity Purple',
            hex: '#9333EA',
            rgb: { r: 147, g: 51, b: 234 },
            usage: 'secondary'
          },
          {
            name: 'Celebration Yellow',
            hex: '#EAB308',
            rgb: { r: 234, g: 179, b: 8 },
            usage: 'accent'
          },
          {
            name: 'Harmony Teal',
            hex: '#14B8A6',
            rgb: { r: 20, g: 184, b: 166 },
            usage: 'accent'
          }
        ],
        typography: {
          primary_font: {
            name: 'Open Sans',
            family: 'Open Sans, sans-serif',
            weights: [400, 600, 700],
            fallbacks: ['Arial', 'sans-serif']
          },
          heading_styles: {
            h1: { size: '2.5rem', weight: 700, lineHeight: 1.2 },
            h2: { size: '2rem', weight: 600, lineHeight: 1.3 }
          },
          body_styles: {
            regular: { size: '1rem', weight: 400, lineHeight: 1.6 }
          }
        },
        tone_guidelines: 'Welcoming and inclusive. Celebrate diversity and cultural exchange. Use language that resonates across cultures.',
        usage_rules: 'Use vibrant colors to represent global diversity. Include multicultural imagery. Ensure accessibility for non-native English speakers.',
        brand_voice: 'Welcoming, inclusive, celebratory',
        do_and_donts: {
          dos: [
            'Celebrate cultural diversity',
            'Use inclusive language',
            'Feature diverse imagery'
          ],
          donts: [
            'Use stereotypical cultural representations',
            'Exclude any cultural groups',
            'Use complex idioms or slang'
          ]
        },
        is_active: true,
        compliance_checked: true,
        last_validation_date: new Date(),
        created_by: users[8]?.id,
        created_at: new Date(),
        updated_at: new Date(),
      }
    ];

    await queryInterface.bulkInsert('brand_kits', brandKits, {});
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete('brand_kits', null, {});
  }
};