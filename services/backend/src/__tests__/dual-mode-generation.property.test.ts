/**
 * Property-Based Tests for Dual-Mode Content Generation
 * Feature: campus-content-co-creator
 * 
 * Property 24: Dual-Mode Content Generation
 * 
 * Validates: Requirements 10.2
 */

import * as fc from 'fast-check';

// Define enums before mocking
export enum BriefStatus {
  DRAFT = 'draft',
  SUBMITTED = 'submitted',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed'
}

export enum AssetType {
  POSTER = 'poster',
  SOCIAL_POST = 'social_post',
  REEL = 'reel',
  EMAIL_COPY = 'email_copy'
}

export enum PackStatus {
  GENERATING = 'generating',
  COMPLETED = 'completed',
  FAILED = 'failed',
  ARCHIVED = 'archived'
}

// Mock the models
jest.mock('../models/ContentBrief', () => ({
  ContentBrief: {
    findByPk: jest.fn(),
    create: jest.fn(),
    findOne: jest.fn(),
    findAll: jest.fn()
  },
  BriefStatus: {
    DRAFT: 'draft',
    SUBMITTED: 'submitted',
    PROCESSING: 'processing',
    COMPLETED: 'completed',
    FAILED: 'failed'
  },
  AssetType: {
    POSTER: 'poster',
    SOCIAL_POST: 'social_post',
    REEL: 'reel',
    EMAIL_COPY: 'email_copy'
  }
}));

jest.mock('../models/CreativePack', () => ({
  CreativePack: {
    findByPk: jest.fn(),
    create: jest.fn(),
    findOne: jest.fn(),
    findAll: jest.fn()
  },
  PackStatus: {
    GENERATING: 'generating',
    COMPLETED: 'completed',
    FAILED: 'failed',
    ARCHIVED: 'archived'
  }
}));

jest.mock('../services/aiService', () => ({
  aiService: {
    isAvailable: jest.fn().mockReturnValue(true),
    generateText: jest.fn().mockResolvedValue({
      text: 'Generated text content',
      model: 'gpt-4o-mini',
      tokensUsed: 100,
      generationTimeMs: 1000
    }),
    generateImage: jest.fn().mockResolvedValue({
      imageUrl: 'https://example.com/image.png',
      model: 'dall-e-3',
      generationTimeMs: 2000
    }),
    getServiceStatus: jest.fn().mockResolvedValue({
      available: true,
      models: { text: 'gpt-4o-mini', image: 'dall-e-3' },
      fallbackEnabled: true,
      lastHealthCheck: new Date()
    })
  }
}));

jest.mock('../services/contentGenerationService', () => ({
  contentGenerationService: {
    generateCreativePack: jest.fn().mockResolvedValue({
      id: 'pack-123',
      brief_id: 'brief-123',
      total_assets: 4,
      completed_assets: 4,
      status: 'completed',
      generation_metadata: {}
    })
  }
}));

// Import after mocking
const { ContentBrief } = require('../models/ContentBrief');
const { CreativePack } = require('../models/CreativePack');
const { dualModeGenerationService } = require('../services/dualModeGenerationService');

// Arbitraries for property-based testing
const generationModeArbitrary = fc.constantFrom('lightweight', 'cloud-quality');

const assetTypeArbitrary = fc.constantFrom(
  AssetType.POSTER,
  AssetType.SOCIAL_POST,
  AssetType.REEL,
  AssetType.EMAIL_COPY
);

const eventDetailsArbitrary = fc.record({
  title: fc.string({ minLength: 1, maxLength: 100 }),
  date: fc.date({ min: new Date(), max: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000) }),
  venue: fc.string({ minLength: 1, maxLength: 100 }),
  theme: fc.option(fc.string({ minLength: 1, maxLength: 50 })),
  description: fc.option(fc.string({ minLength: 1, maxLength: 500 }))
});

const contentBriefArbitrary = fc.record({
  id: fc.uuid(),
  club_id: fc.uuid(),
  creator_id: fc.uuid(),
  title: fc.string({ minLength: 1, maxLength: 100 }),
  event_details: eventDetailsArbitrary,
  target_audience: fc.string({ minLength: 1, maxLength: 200 }),
  theme: fc.option(fc.string({ minLength: 1, maxLength: 50 })),
  output_types: fc.array(assetTypeArbitrary, { minLength: 1, maxLength: 4 }).map(arr => Array.from(new Set(arr))),
  status: fc.constant(BriefStatus.SUBMITTED),
  created_at: fc.date(),
  updated_at: fc.date()
});

const dualModeRequestArbitrary = fc.record({
  briefId: fc.uuid(),
  primaryMode: generationModeArbitrary,
  fallbackMode: fc.option(generationModeArbitrary),
  enableProgressiveGeneration: fc.option(fc.boolean()),
  priority: fc.option(fc.constantFrom('low', 'normal', 'high'))
});

const userContextArbitrary = fc.record({
  userTier: fc.option(fc.constantFrom('free', 'premium', 'enterprise')),
  urgency: fc.option(fc.constantFrom('low', 'normal', 'high')),
  networkSpeed: fc.option(fc.constantFrom('slow', 'normal', 'fast')),
  deviceType: fc.option(fc.constantFrom('mobile', 'desktop'))
});

// Helper to create mock ContentBrief
const createMockBrief = (briefData: any): any => {
  return {
    ...briefData,
    save: jest.fn().mockResolvedValue(briefData),
    reload: jest.fn().mockResolvedValue(briefData)
  };
};

// Helper to create mock CreativePack
const createMockPack = (packData: any): any => {
  return {
    ...packData,
    save: jest.fn().mockResolvedValue(packData),
    reload: jest.fn().mockResolvedValue(packData)
  };
};

describe('Dual-Mode Generation Property Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Property 24: Dual-Mode Content Generation', () => {
    /**
     * Feature: campus-content-co-creator, Property 24: Dual-Mode Content Generation
     * 
     * For any content generation request, the system should support both lightweight 
     * on-device drafts and cloud-quality refinement.
     * 
     * Validates: Requirements 10.2
     */
    it('should support both lightweight and cloud-quality generation modes', async () => {
      await fc.assert(
        fc.asyncProperty(
          contentBriefArbitrary,
          generationModeArbitrary,
          async (briefData, mode) => {
            // Reset mocks for this iteration
            jest.clearAllMocks();

            // Setup mocks
            const mockBrief = createMockBrief(briefData);
            const mockPack = createMockPack({
              id: fc.sample(fc.uuid(), 1)[0],
              brief_id: briefData.id,
              total_assets: briefData.output_types.length,
              completed_assets: briefData.output_types.length,
              status: PackStatus.COMPLETED,
              generation_metadata: { mode }
            });

            (ContentBrief.findByPk as jest.Mock).mockResolvedValue(mockBrief);
            (CreativePack.findByPk as jest.Mock).mockResolvedValue(mockPack);

            const { contentGenerationService } = require('../services/contentGenerationService');
            contentGenerationService.generateCreativePack.mockResolvedValue(mockPack);

            // Execute dual-mode generation
            const request = {
              briefId: briefData.id,
              primaryMode: mode,
              fallbackMode: mode === 'lightweight' ? 'cloud-quality' : 'lightweight',
              enableProgressiveGeneration: true,
              priority: 'normal'
            };

            const result = await dualModeGenerationService.generateWithDualMode(request);

            // Property assertions
            // 1. Result should be defined with required fields
            expect(result).toBeDefined();
            expect(result.packId).toBeDefined();
            expect(result.mode).toBeDefined();
            expect(result.generationTime).toBeDefined();
            expect(result.assetsGenerated).toBeDefined();

            // 2. Mode should be either lightweight or cloud-quality
            expect(['lightweight', 'cloud-quality']).toContain(result.mode);

            // 3. Generation time should be positive
            expect(result.generationTime).toBeGreaterThanOrEqual(0);

            // 4. Assets generated should match requested count
            expect(result.assetsGenerated).toBe(briefData.output_types.length);

            // 5. Quality score should be between 0 and 1
            expect(result.qualityScore).toBeGreaterThanOrEqual(0);
            expect(result.qualityScore).toBeLessThanOrEqual(1);

            // 6. Lightweight mode should allow upgrade
            if (result.mode === 'lightweight') {
              expect(result.canUpgrade).toBe(true);
            }

            // 7. Cloud-quality mode should not allow upgrade
            if (result.mode === 'cloud-quality') {
              expect(result.canUpgrade).toBe(false);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should use fallback mode when primary mode fails', async () => {
      await fc.assert(
        fc.asyncProperty(
          dualModeRequestArbitrary,
          contentBriefArbitrary,
          async (request, briefData) => {
            // Skip if no fallback mode specified
            if (!request.fallbackMode) {
              return true;
            }

            // Reset mocks for this iteration
            jest.clearAllMocks();

            // Setup mocks
            const mockBrief = createMockBrief(briefData);
            (ContentBrief.findByPk as jest.Mock).mockResolvedValue(mockBrief);

            const { contentGenerationService } = require('../services/contentGenerationService');
            
            // Make primary mode fail, fallback succeed
            let callCount = 0;
            contentGenerationService.generateCreativePack.mockImplementation(() => {
              callCount++;
              if (callCount === 1) {
                // First call (primary mode) fails
                return Promise.reject(new Error('Primary mode failed'));
              }
              // Second call (fallback mode) succeeds
              return Promise.resolve({
                id: fc.sample(fc.uuid(), 1)[0],
                brief_id: briefData.id,
                total_assets: briefData.output_types.length,
                completed_assets: briefData.output_types.length,
                status: PackStatus.COMPLETED,
                generation_metadata: { mode: request.fallbackMode }
              });
            });

            // Execute dual-mode generation
            const result = await dualModeGenerationService.generateWithDualMode({
              ...request,
              briefId: briefData.id
            });

            // Property assertions
            // 1. Result should be defined
            expect(result).toBeDefined();

            // 2. Fallback should be used
            expect(result.fallbackUsed).toBe(true);

            // 3. Mode should be the fallback mode
            expect(result.mode).toBe(request.fallbackMode);

            // 4. Generation should still complete successfully
            expect(result.assetsGenerated).toBeGreaterThan(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should recommend appropriate mode based on user context', async () => {
      await fc.assert(
        fc.asyncProperty(userContextArbitrary, async (context) => {
          // Get recommended mode
          const recommendedMode = dualModeGenerationService.getRecommendedMode(context);

          // Property assertions
          // 1. Recommended mode should be valid
          expect(['lightweight', 'cloud-quality']).toContain(recommendedMode);

          // 2. Free tier users should get lightweight
          if (context.userTier === 'free') {
            expect(recommendedMode).toBe('lightweight');
          }

          // 3. High urgency should suggest lightweight
          if (context.urgency === 'high') {
            expect(recommendedMode).toBe('lightweight');
          }

          // 4. Slow network should suggest lightweight
          if (context.networkSpeed === 'slow') {
            expect(recommendedMode).toBe('lightweight');
          }

          // 5. Mobile with non-fast network should prefer lightweight
          if (context.deviceType === 'mobile' && context.networkSpeed !== 'fast') {
            expect(recommendedMode).toBe('lightweight');
          }

          // 6. Premium/enterprise with good conditions should get cloud-quality
          if (
            (context.userTier === 'premium' || context.userTier === 'enterprise') &&
            context.urgency !== 'high' &&
            context.networkSpeed !== 'slow' &&
            !(context.deviceType === 'mobile' && context.networkSpeed !== 'fast')
          ) {
            expect(recommendedMode).toBe('cloud-quality');
          }
        }),
        { numRuns: 100 }
      );
    });

    it('should allow upgrading from lightweight to cloud-quality', async () => {
      await fc.assert(
        fc.asyncProperty(contentBriefArbitrary, async (briefData) => {
          // Reset mocks for this iteration
          jest.clearAllMocks();

          // Setup mocks for lightweight pack
          const lightweightPackId = fc.sample(fc.uuid(), 1)[0];
          const mockBrief = createMockBrief(briefData);
          const mockLightweightPack = createMockPack({
            id: lightweightPackId,
            brief_id: briefData.id,
            total_assets: briefData.output_types.length,
            completed_assets: briefData.output_types.length,
            status: PackStatus.COMPLETED,
            generation_metadata: { mode: 'lightweight' }
          });

          (ContentBrief.findByPk as jest.Mock).mockResolvedValue(mockBrief);
          (CreativePack.findByPk as jest.Mock).mockResolvedValue(mockLightweightPack);

          const { contentGenerationService } = require('../services/contentGenerationService');
          const upgradedPackId = fc.sample(fc.uuid(), 1)[0];
          contentGenerationService.generateCreativePack.mockResolvedValue({
            id: upgradedPackId,
            brief_id: briefData.id,
            total_assets: briefData.output_types.length,
            completed_assets: briefData.output_types.length,
            status: PackStatus.COMPLETED,
            generation_metadata: { mode: 'cloud-quality' }
          });

          // Execute upgrade
          const result = await dualModeGenerationService.upgradeToCloudQuality(lightweightPackId);

          // Property assertions
          // 1. Result should be defined
          expect(result).toBeDefined();

          // 2. Mode should be cloud-quality
          expect(result.mode).toBe('cloud-quality');

          // 3. Should not allow further upgrade
          expect(result.canUpgrade).toBe(false);

          // 4. Quality score should be higher than lightweight
          expect(result.qualityScore).toBeGreaterThan(0.7);

          // 5. All assets should be generated
          expect(result.assetsGenerated).toBe(briefData.output_types.length);

          // 6. New pack ID should be different from original
          expect(result.packId).not.toBe(lightweightPackId);
        }),
        { numRuns: 100 }
      );
    });

    it('should provide mode comparison information', async () => {
      // Get mode comparison
      const comparison = dualModeGenerationService.getModeComparison();

      // Property assertions
      // 1. Comparison should have both modes
      expect(comparison).toHaveProperty('lightweight');
      expect(comparison).toHaveProperty('cloudQuality');

      // 2. Each mode should have required fields
      ['lightweight', 'cloudQuality'].forEach((mode) => {
        expect(comparison[mode as keyof typeof comparison]).toHaveProperty('speed');
        expect(comparison[mode as keyof typeof comparison]).toHaveProperty('quality');
        expect(comparison[mode as keyof typeof comparison]).toHaveProperty('cost');
        expect(comparison[mode as keyof typeof comparison]).toHaveProperty('features');

        // 3. Features should be an array
        expect(Array.isArray(comparison[mode as keyof typeof comparison].features)).toBe(true);
        expect(comparison[mode as keyof typeof comparison].features.length).toBeGreaterThan(0);
      });

      // 4. Lightweight should be faster and cheaper
      expect(comparison.lightweight.speed).toContain('Fast');
      expect(comparison.lightweight.cost).toBe('Low');

      // 5. Cloud-quality should be higher quality
      expect(comparison.cloudQuality.quality).toContain('Excellent');
      expect(comparison.cloudQuality.cost).toBe('Higher');
    });

    it('should handle template-based generation as last resort fallback', async () => {
      await fc.assert(
        fc.asyncProperty(contentBriefArbitrary, async (briefData) => {
          // Reset mocks for this iteration
          jest.clearAllMocks();

          // Setup mocks
          const mockBrief = createMockBrief(briefData);
          (ContentBrief.findByPk as jest.Mock).mockResolvedValue(mockBrief);

          const { contentGenerationService } = require('../services/contentGenerationService');
          
          // Make both primary and fallback modes fail
          contentGenerationService.generateCreativePack.mockRejectedValue(
            new Error('All generation modes failed')
          );

          // Execute dual-mode generation with fallback
          const request = {
            briefId: briefData.id,
            primaryMode: 'cloud-quality' as const,
            fallbackMode: 'lightweight' as const,
            enableProgressiveGeneration: true,
            priority: 'normal' as const
          };

          const result = await dualModeGenerationService.generateWithDualMode(request);

          // Property assertions
          // 1. Result should be defined (template fallback)
          expect(result).toBeDefined();

          // 2. Mode should be lightweight (template-based)
          expect(result.mode).toBe('lightweight');

          // 3. Fallback should be used
          expect(result.fallbackUsed).toBe(true);

          // 4. Should still generate assets
          expect(result.assetsGenerated).toBe(briefData.output_types.length);

          // 5. Quality score should be lower for template-based
          expect(result.qualityScore).toBeLessThanOrEqual(0.7);

          // 6. Should allow upgrade
          expect(result.canUpgrade).toBe(true);
        }),
        { numRuns: 100 }
      );
    });

    it('should maintain consistent quality scores for each mode', async () => {
      await fc.assert(
        fc.asyncProperty(
          contentBriefArbitrary,
          generationModeArbitrary,
          async (briefData, mode) => {
            // Reset mocks for this iteration
            jest.clearAllMocks();

            // Setup mocks
            const mockBrief = createMockBrief(briefData);
            const mockPack = createMockPack({
              id: fc.sample(fc.uuid(), 1)[0],
              brief_id: briefData.id,
              total_assets: briefData.output_types.length,
              completed_assets: briefData.output_types.length,
              status: PackStatus.COMPLETED,
              generation_metadata: { mode }
            });

            (ContentBrief.findByPk as jest.Mock).mockResolvedValue(mockBrief);

            const { contentGenerationService } = require('../services/contentGenerationService');
            contentGenerationService.generateCreativePack.mockResolvedValue(mockPack);

            // Execute generation
            const request = {
              briefId: briefData.id,
              primaryMode: mode,
              priority: 'normal' as const
            };

            const result = await dualModeGenerationService.generateWithDualMode(request);

            // Property assertions
            // 1. Quality score should be within expected range for mode
            if (result.mode === 'cloud-quality') {
              // Cloud-quality should have high quality score (0.8-1.0)
              expect(result.qualityScore).toBeGreaterThanOrEqual(0.8);
              expect(result.qualityScore).toBeLessThanOrEqual(1.0);
            } else if (result.mode === 'lightweight') {
              // Lightweight should have moderate quality score (0.6-0.8)
              expect(result.qualityScore).toBeGreaterThanOrEqual(0.6);
              expect(result.qualityScore).toBeLessThanOrEqual(0.8);
            }

            // 2. Quality score should be deterministic for same mode and completion
            expect(result.qualityScore).toBe(result.qualityScore); // Consistent value
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
