/**
 * Property-Based Tests for Export Functionality
 * Feature: campus-content-co-creator
 * 
 * Property 19: Multi-Format Export Capability
 * Property 20: Social Media Scheduling
 * 
 * Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5
 */

import * as fc from 'fast-check';
import * as fs from 'fs/promises';
import * as path from 'path';

// Define enums before mocking
export enum AssetType {
  POSTER = 'poster',
  SOCIAL_POST = 'social_post',
  REEL = 'reel',
  EMAIL_COPY = 'email_copy'
}

export enum AssetStatus {
  GENERATING = 'generating',
  DRAFT = 'draft',
  IN_REVIEW = 'in_review',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  PUBLISHED = 'published',
  ARCHIVED = 'archived'
}

export enum ExportFormat {
  PNG = 'png',
  PDF = 'pdf',
  MP4 = 'mp4'
}

// Mock the models
jest.mock('../models/Asset', () => ({
  Asset: {
    findByPk: jest.fn(),
    create: jest.fn(),
    findOne: jest.fn(),
    findAll: jest.fn()
  },
  AssetStatus: {
    GENERATING: 'generating',
    DRAFT: 'draft',
    IN_REVIEW: 'in_review',
    APPROVED: 'approved',
    REJECTED: 'rejected',
    PUBLISHED: 'published',
    ARCHIVED: 'archived'
  },
  ExportFormat: {
    PNG: 'png',
    PDF: 'pdf',
    MP4: 'mp4'
  }
}));

jest.mock('../models/ContentBrief', () => ({
  AssetType: {
    POSTER: 'poster',
    SOCIAL_POST: 'social_post',
    REEL: 'reel',
    EMAIL_COPY: 'email_copy'
  }
}));

import { exportService } from '../services/exportService';
import { socialMediaSchedulingService } from '../services/socialMediaSchedulingService';

// Override the export path for testing
const testExportPath = path.join(__dirname, '../../test-exports');
process.env.EXPORT_PATH = testExportPath;

// Helper to create mock asset
function createMockAsset(data: any): any {
  const mockAsset = {
    id: data.id,
    pack_id: data.pack_id || 'pack_123',
    type: data.type,
    name: data.name,
    description: data.description,
    content_data: data.content_data || {},
    export_formats: data.export_formats || [],
    file_urls: data.file_urls || {},
    version: data.version || 1,
    status: data.status || AssetStatus.DRAFT,
    dimensions: data.dimensions,
    metadata: data.metadata || {},
    creator_id: data.creator_id || 'user_123',
    created_at: new Date(),
    updated_at: new Date(),
    addExportFormat: jest.fn().mockImplementation(async function(this: any, format: ExportFormat, url: string) {
      this.export_formats = [...new Set([...this.export_formats, format])];
      this.file_urls = { ...this.file_urls, [format]: url };
      return this;
    }),
    updateComplianceScore: jest.fn(),
    incrementVersion: jest.fn(),
    isApproved: jest.fn().mockReturnValue(data.status === AssetStatus.APPROVED),
    isPublished: jest.fn().mockReturnValue(data.status === AssetStatus.PUBLISHED)
  };
  return mockAsset;
}

// Fast-check arbitraries
const assetTypeArb = fc.constantFrom(
  AssetType.POSTER,
  AssetType.SOCIAL_POST,
  AssetType.REEL,
  AssetType.EMAIL_COPY
);

const assetStatusArb = fc.constantFrom(
  AssetStatus.DRAFT,
  AssetStatus.IN_REVIEW,
  AssetStatus.APPROVED,
  AssetStatus.PUBLISHED
);

const exportFormatArb = fc.constantFrom(
  ExportFormat.PNG,
  ExportFormat.PDF,
  ExportFormat.MP4
);

const dimensionsArb = fc.record({
  width: fc.integer({ min: 100, max: 4000 }),
  height: fc.integer({ min: 100, max: 4000 })
});

const assetArb = fc.record({
  id: fc.uuid(),
  type: assetTypeArb,
  name: fc.string({ minLength: 1, maxLength: 50 }).map(s => s.replace(/[^a-zA-Z0-9-_ ]/g, '_')),
  description: fc.option(fc.string({ maxLength: 500 }), { nil: undefined }),
  status: assetStatusArb,
  dimensions: fc.option(dimensionsArb, { nil: undefined }),
  creator_id: fc.uuid()
}).map(createMockAsset);

const qualityArb = fc.constantFrom('draft' as const, 'print' as const, 'web' as const);

const exportOptionsArb = fc.record({
  format: exportFormatArb,
  quality: fc.option(qualityArb, { nil: undefined }),
  dimensions: fc.option(dimensionsArb, { nil: undefined }),
  dpi: fc.option(fc.integer({ min: 72, max: 600 }), { nil: undefined })
});

const platformArb = fc.constantFrom(
  'instagram',
  'facebook',
  'twitter',
  'linkedin',
  'tiktok'
);

const futureDateArb = fc.date({ min: new Date(Date.now() + 60000) }); // At least 1 minute in future

const schedulingOptionsArb = fc.record({
  platform: platformArb,
  scheduled_time: futureDateArb,
  caption: fc.string({ minLength: 1, maxLength: 500 }),
  hashtags: fc.option(fc.array(fc.string({ minLength: 2, maxLength: 30 }), { maxLength: 10 }), { nil: undefined }),
  auto_optimize: fc.option(fc.boolean(), { nil: undefined })
});

describe('Export Functionality Property Tests', () => {
  beforeAll(async () => {
    // Create test export directory
    await fs.mkdir(testExportPath, { recursive: true });
  });

  beforeEach(async () => {
    // Ensure directory exists for each test
    await fs.mkdir(testExportPath, { recursive: true });
  });

  afterAll(async () => {
    // Clean up test exports
    try {
      const files = await fs.readdir(testExportPath);
      for (const file of files) {
        await fs.unlink(path.join(testExportPath, file));
      }
      await fs.rmdir(testExportPath);
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  describe('Property 19: Multi-Format Export Capability', () => {
    /**
     * For any content asset, the system should export in appropriate formats 
     * (PNG/PDF for static, MP4 for video) while maintaining quality and tracking export history.
     */

    test('PNG export should succeed for any non-video asset and track history', async () => {
      await fc.assert(
        fc.asyncProperty(
          assetArb.filter(asset => asset.type !== AssetType.REEL),
          exportOptionsArb.filter(opts => opts.format === ExportFormat.PNG),
          async (asset, options) => {
            // Export to PNG
            const result = await exportService.exportToPNG(asset, options);

            // Should succeed
            expect(result.success).toBe(true);
            expect(result.url).toBeDefined();
            expect(result.filePath).toBeDefined();
            expect(result.fileSize).toBeGreaterThan(0);

            // Should maintain quality specifications
            expect(result.metadata).toBeDefined();
            expect(result.metadata?.format).toBe('PNG');

            // Should track export history
            const history = exportService.getExportHistory(asset.id);
            expect(history.length).toBeGreaterThan(0);
            expect(history.some(h => h.format === ExportFormat.PNG)).toBe(true);

            // Should update asset with export format
            expect(asset.addExportFormat).toHaveBeenCalledWith(
              ExportFormat.PNG,
              expect.any(String)
            );
          }
        ),
        { numRuns: 100 }
      );
    });

    test('PDF export should succeed for any non-video asset with print-ready specs', async () => {
      await fc.assert(
        fc.asyncProperty(
          assetArb.filter(asset => asset.type !== AssetType.REEL),
          exportOptionsArb.filter(opts => opts.format === ExportFormat.PDF),
          async (asset, options) => {
            // Export to PDF
            const result = await exportService.exportToPDF(asset, options);

            // Should succeed
            expect(result.success).toBe(true);
            expect(result.url).toBeDefined();
            expect(result.filePath).toBeDefined();
            expect(result.fileSize).toBeGreaterThan(0);

            // Should maintain print-ready specifications
            expect(result.metadata).toBeDefined();
            expect(result.metadata?.format).toBe('PDF');
            expect(result.metadata?.dpi).toBeDefined();

            // Should track export history
            const history = exportService.getExportHistory(asset.id);
            expect(history.some(h => h.format === ExportFormat.PDF)).toBe(true);

            // Should update asset with export format
            expect(asset.addExportFormat).toHaveBeenCalledWith(
              ExportFormat.PDF,
              expect.any(String)
            );
          }
        ),
        { numRuns: 100 }
      );
    });

    test('MP4 export should succeed only for video/reel assets', async () => {
      await fc.assert(
        fc.asyncProperty(
          assetArb,
          exportOptionsArb.filter(opts => opts.format === ExportFormat.MP4),
          async (asset, options) => {
            // Export to MP4
            const result = await exportService.exportToMP4(asset, options);

            if (asset.type === AssetType.REEL) {
              // Should succeed for video content
              expect(result.success).toBe(true);
              expect(result.url).toBeDefined();
              expect(result.filePath).toBeDefined();
              expect(result.fileSize).toBeGreaterThan(0);
              expect(result.metadata?.format).toBe('MP4');

              // Should track export history
              const history = exportService.getExportHistory(asset.id);
              expect(history.some(h => h.format === ExportFormat.MP4)).toBe(true);
            } else {
              // Should fail for non-video content
              expect(result.success).toBe(false);
              expect(result.error).toContain('only available for video/reel content');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('Multi-format export should handle all requested formats correctly', async () => {
      await fc.assert(
        fc.asyncProperty(
          assetArb,
          fc.array(exportFormatArb, { minLength: 1, maxLength: 3 }).map(arr => [...new Set(arr)]),
          async (asset, formats) => {
            // Export to multiple formats
            const results = await exportService.exportMultipleFormats(asset, formats);

            // Should return results for all requested formats
            expect(Object.keys(results)).toHaveLength(formats.length);

            for (const format of formats) {
              expect(results[format]).toBeDefined();

              // Check format-specific success criteria
              if (format === ExportFormat.MP4 && asset.type !== AssetType.REEL) {
                expect(results[format].success).toBe(false);
              } else if (format !== ExportFormat.MP4) {
                expect(results[format].success).toBe(true);
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('Export history should track all exports with complete metadata', async () => {
      await fc.assert(
        fc.asyncProperty(
          assetArb.filter(asset => asset.type !== AssetType.REEL),
          fc.array(exportFormatArb.filter(f => f !== ExportFormat.MP4), { minLength: 1, maxLength: 3 }),
          async (asset, formats) => {
            // Perform multiple exports
            for (const format of formats) {
              if (format === ExportFormat.PNG) {
                await exportService.exportToPNG(asset, { format });
              } else if (format === ExportFormat.PDF) {
                await exportService.exportToPDF(asset, { format });
              }
            }

            // Check export history
            const history = exportService.getExportHistory(asset.id);
            expect(history.length).toBeGreaterThanOrEqual(formats.length);

            // Each history entry should have complete metadata
            for (const entry of history) {
              expect(entry.id).toBeDefined();
              expect(entry.asset_id).toBe(asset.id);
              expect(entry.format).toBeDefined();
              expect(entry.exported_at).toBeInstanceOf(Date);
              expect(entry.file_url).toBeDefined();
              expect(entry.file_size_bytes).toBeGreaterThan(0);
              expect(entry.export_options).toBeDefined();
              expect(entry.user_id).toBeDefined();
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('Export usage statistics should accurately reflect export activity', async () => {
      await fc.assert(
        fc.asyncProperty(
          assetArb.filter(asset => asset.type !== AssetType.REEL),
          fc.integer({ min: 1, max: 5 }),
          async (asset, exportCount) => {
            // Perform multiple exports
            for (let i = 0; i < exportCount; i++) {
              await exportService.exportToPNG(asset, { format: ExportFormat.PNG });
            }

            // Get usage stats
            const stats = exportService.getExportUsageStats(asset.id);

            // Should accurately track exports
            expect(stats.total_exports).toBeGreaterThanOrEqual(exportCount);
            expect(stats.formats_used).toContain(ExportFormat.PNG);
            expect(stats.total_size_bytes).toBeGreaterThan(0);
            expect(stats.last_export).toBeInstanceOf(Date);
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe('Property 20: Social Media Scheduling', () => {
    /**
     * For any approved content, the system should provide basic social media 
     * scheduling functionality.
     */

    test('Scheduling should succeed for any valid platform and future time', async () => {
      await fc.assert(
        fc.asyncProperty(
          assetArb.filter(asset => asset.status === AssetStatus.APPROVED),
          schedulingOptionsArb,
          fc.uuid(),
          async (asset, options, userId) => {
            // Determine if this combination should succeed
            const assetFormat = asset.type === AssetType.REEL ? 'mp4' : 'png';
            const platform = socialMediaSchedulingService.getPlatform(options.platform);
            const isCompatible = platform?.supportedFormats.includes(assetFormat);

            if (isCompatible) {
              // Should succeed for compatible combinations
              const scheduledPost = await socialMediaSchedulingService.schedulePost(
                asset,
                options,
                userId
              );

              // Should create scheduled post
              expect(scheduledPost).toBeDefined();
              expect(scheduledPost.id).toBeDefined();
              expect(scheduledPost.asset_id).toBe(asset.id);
              expect(scheduledPost.platform).toBe(options.platform);
              expect(scheduledPost.scheduled_time).toEqual(options.scheduled_time);
              expect(scheduledPost.caption).toBeDefined();
              expect(scheduledPost.status).toBe('scheduled');
              expect(scheduledPost.created_by).toBe(userId);
              expect(scheduledPost.created_at).toBeInstanceOf(Date);
            } else {
              // Should fail for incompatible combinations
              await expect(
                socialMediaSchedulingService.schedulePost(asset, options, userId)
              ).rejects.toThrow('not supported');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('Scheduling should reject past dates', async () => {
      await fc.assert(
        fc.asyncProperty(
          assetArb.filter(asset => asset.status === AssetStatus.APPROVED && asset.type !== AssetType.REEL),
          platformArb.filter(p => p !== 'tiktok'), // TikTok only supports video
          fc.string({ minLength: 1, maxLength: 100 }),
          fc.uuid(),
          async (asset, platform, caption, userId) => {
            const pastDate = new Date(Date.now() - 60000); // 1 minute ago

            // Attempt to schedule in the past
            await expect(
              socialMediaSchedulingService.schedulePost(
                asset,
                {
                  platform,
                  scheduled_time: pastDate,
                  caption
                },
                userId
              )
            ).rejects.toThrow('must be in the future');
          }
        ),
        { numRuns: 50 }
      );
    });

    test('Scheduling should validate platform compatibility', async () => {
      await fc.assert(
        fc.asyncProperty(
          assetArb,
          schedulingOptionsArb,
          fc.uuid(),
          async (asset, options, userId) => {
            // Get platform info
            const platform = socialMediaSchedulingService.getPlatform(options.platform);
            expect(platform).toBeDefined();

            // Determine expected asset format
            let assetFormat = 'png';
            if (asset.type === AssetType.REEL) {
              assetFormat = 'mp4';
            }

            // Check if format is supported
            const isSupported = platform!.supportedFormats.includes(assetFormat);

            if (isSupported) {
              // Should succeed if format is supported
              const result = await socialMediaSchedulingService.schedulePost(
                asset,
                options,
                userId
              );
              expect(result.status).toBe('scheduled');
            } else {
              // Should fail if format is not supported
              await expect(
                socialMediaSchedulingService.schedulePost(asset, options, userId)
              ).rejects.toThrow('not supported');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('Multi-platform scheduling should handle all platforms independently', async () => {
      await fc.assert(
        fc.asyncProperty(
          assetArb.filter(asset => asset.status === AssetStatus.APPROVED && asset.type !== AssetType.REEL),
          fc.array(schedulingOptionsArb, { minLength: 1, maxLength: 3 }),
          fc.uuid(),
          async (asset, platformOptions, userId) => {
            // Schedule to multiple platforms
            const results = await socialMediaSchedulingService.scheduleMultiplePlatforms(
              asset,
              platformOptions,
              userId
            );

            // Should return results for all platforms
            expect(results).toHaveLength(platformOptions.length);

            // Each result should have appropriate status
            for (const result of results) {
              expect(result.asset_id).toBe(asset.id);
              expect(result.created_by).toBe(userId);
              expect(['scheduled', 'failed']).toContain(result.status);

              if (result.status === 'failed') {
                expect(result.error_message).toBeDefined();
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('Scheduled posts should be retrievable and manageable', async () => {
      await fc.assert(
        fc.asyncProperty(
          assetArb.filter(asset => asset.status === AssetStatus.APPROVED && asset.type !== AssetType.REEL),
          schedulingOptionsArb.filter(opts => opts.platform !== 'tiktok'), // TikTok only supports video
          fc.uuid(),
          async (asset, options, userId) => {
            // Schedule post
            const scheduledPost = await socialMediaSchedulingService.schedulePost(
              asset,
              options,
              userId
            );

            // Should be retrievable by asset ID
            const assetPosts = socialMediaSchedulingService.getScheduledPosts(asset.id);
            expect(assetPosts.some(p => p.id === scheduledPost.id)).toBe(true);

            // Should be retrievable by user ID
            const userPosts = socialMediaSchedulingService.getUserScheduledPosts(userId);
            expect(userPosts.some(p => p.id === scheduledPost.id)).toBe(true);

            // Note: We don't check the scheduling queue because the simulation
            // may have already processed the post by the time we check
          }
        ),
        { numRuns: 100 }
      );
    });

    test('Caption optimization should respect platform character limits', async () => {
      await fc.assert(
        fc.asyncProperty(
          assetArb.filter(asset => asset.status === AssetStatus.APPROVED && asset.type !== AssetType.REEL),
          platformArb.filter(p => p !== 'tiktok'), // TikTok only supports video
          fc.string({ minLength: 1, maxLength: 5000 }),
          futureDateArb,
          fc.uuid(),
          async (asset, platform, longCaption, scheduledTime, userId) => {
            // Schedule with auto-optimization
            const scheduledPost = await socialMediaSchedulingService.schedulePost(
              asset,
              {
                platform,
                scheduled_time: scheduledTime,
                caption: longCaption,
                auto_optimize: true
              },
              userId
            );

            // Get platform info
            const platformInfo = socialMediaSchedulingService.getPlatform(platform);
            
            // Caption should respect character limit
            if (platformInfo?.maxCharacters) {
              expect(scheduledPost.caption.length).toBeLessThanOrEqual(platformInfo.maxCharacters);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('Platform recommendations should be based on asset characteristics', async () => {
      await fc.assert(
        fc.asyncProperty(
          assetArb,
          async (asset) => {
            // Get platform recommendations
            const recommendations = socialMediaSchedulingService.getPlatformRecommendations(asset);

            // Should return recommendations
            expect(Array.isArray(recommendations)).toBe(true);

            // Each recommendation should have required fields and positive score
            for (const rec of recommendations) {
              expect(rec.platform).toBeDefined();
              expect(rec.score).toBeGreaterThan(0);
              expect(Array.isArray(rec.reasons)).toBe(true);
              expect(rec.reasons.length).toBeGreaterThan(0);
            }

            // Recommendations should be sorted by score (descending)
            for (let i = 1; i < recommendations.length; i++) {
              expect(recommendations[i - 1].score).toBeGreaterThanOrEqual(recommendations[i].score);
            }
            
            // At least one recommendation should exist for any asset
            // (even if some platforms are incompatible, there should be compatible ones)
            if (asset.type === AssetType.REEL) {
              // Video assets should have at least TikTok as a recommendation
              expect(recommendations.length).toBeGreaterThan(0);
            } else {
              // Non-video assets should have recommendations from image-supporting platforms
              expect(recommendations.length).toBeGreaterThan(0);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
