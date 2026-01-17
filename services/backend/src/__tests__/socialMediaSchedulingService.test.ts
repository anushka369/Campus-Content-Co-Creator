// Mock the models to avoid database dependency
jest.mock('../models/Asset', () => ({
  ExportFormat: {
    PNG: 'png',
    PDF: 'pdf',
    MP4: 'mp4',
    SVG: 'svg',
    JSON: 'json'
  }
}));

// Import after mocking
import { socialMediaSchedulingService } from '../services/socialMediaSchedulingService';

// Mock Asset for testing
const createMockAsset = (overrides: any = {}): any => {
  return {
    id: 'test-asset-id',
    pack_id: 'test-pack-id',
    name: 'Test Asset',
    type: 'poster',
    content_data: { test: 'data' },
    export_formats: ['png'],
    file_urls: {},
    version: 1,
    status: 'draft',
    dimensions: { width: 1920, height: 1080 },
    metadata: {},
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides
  };
};

describe('SocialMediaSchedulingService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Platform Management', () => {
    it('should return supported platforms', () => {
      const platforms = socialMediaSchedulingService.getSupportedPlatforms();
      
      expect(platforms.length).toBeGreaterThan(0);
      expect(platforms.some(p => p.id === 'instagram')).toBe(true);
      expect(platforms.some(p => p.id === 'facebook')).toBe(true);
      expect(platforms.some(p => p.id === 'twitter')).toBe(true);
    });

    it('should get specific platform information', () => {
      const instagram = socialMediaSchedulingService.getPlatform('instagram');
      
      expect(instagram).toBeDefined();
      expect(instagram?.displayName).toBe('Instagram');
      expect(instagram?.maxCharacters).toBe(2200);
      expect(instagram?.supportedFormats).toContain('png');
    });
  });

  describe('Post Scheduling', () => {
    it('should schedule a post successfully', async () => {
      const mockAsset = createMockAsset();
      const futureTime = new Date();
      futureTime.setHours(futureTime.getHours() + 1);

      const options = {
        platform: 'instagram',
        scheduled_time: futureTime,
        caption: 'Test post caption',
        hashtags: ['#test', '#campus']
      };

      const scheduledPost = await socialMediaSchedulingService.schedulePost(
        mockAsset,
        options,
        'user-123'
      );

      expect(scheduledPost.id).toBeDefined();
      expect(scheduledPost.asset_id).toBe('test-asset-id');
      expect(scheduledPost.platform).toBe('instagram');
      expect(scheduledPost.caption).toBe('Test post caption');
      expect(scheduledPost.status).toBe('scheduled');
    });

    it('should reject scheduling for unsupported platform', async () => {
      const mockAsset = createMockAsset();
      const futureTime = new Date();
      futureTime.setHours(futureTime.getHours() + 1);

      const options = {
        platform: 'unsupported-platform',
        scheduled_time: futureTime,
        caption: 'Test post caption'
      };

      await expect(
        socialMediaSchedulingService.schedulePost(mockAsset, options, 'user-123')
      ).rejects.toThrow('Unsupported platform: unsupported-platform');
    });

    it('should reject scheduling for past time', async () => {
      const mockAsset = createMockAsset();
      const pastTime = new Date();
      pastTime.setHours(pastTime.getHours() - 1);

      const options = {
        platform: 'instagram',
        scheduled_time: pastTime,
        caption: 'Test post caption'
      };

      await expect(
        socialMediaSchedulingService.schedulePost(mockAsset, options, 'user-123')
      ).rejects.toThrow('Scheduled time must be in the future');
    });

    it('should reject caption that exceeds platform character limit', async () => {
      const mockAsset = createMockAsset();
      const futureTime = new Date();
      futureTime.setHours(futureTime.getHours() + 1);

      // Create a very long caption that exceeds Twitter's 280 character limit
      const longCaption = 'a'.repeat(300);

      const options = {
        platform: 'twitter',
        scheduled_time: futureTime,
        caption: longCaption
      };

      await expect(
        socialMediaSchedulingService.schedulePost(mockAsset, options, 'user-123')
      ).rejects.toThrow('Caption exceeds Twitter/X character limit of 280');
    });
  });

  describe('Multiple Platform Scheduling', () => {
    it('should schedule to multiple platforms', async () => {
      const mockAsset = createMockAsset();
      const futureTime = new Date();
      futureTime.setHours(futureTime.getHours() + 1);

      const platformOptions = [
        {
          platform: 'instagram',
          scheduled_time: futureTime,
          caption: 'Instagram post'
        },
        {
          platform: 'facebook',
          scheduled_time: futureTime,
          caption: 'Facebook post'
        }
      ];

      const results = await socialMediaSchedulingService.scheduleMultiplePlatforms(
        mockAsset,
        platformOptions,
        'user-123'
      );

      expect(results).toHaveLength(2);
      expect(results[0].platform).toBe('instagram');
      expect(results[1].platform).toBe('facebook');
      expect(results.every(r => r.status === 'scheduled')).toBe(true);
    });

    it('should handle mixed success/failure in batch scheduling', async () => {
      const mockAsset = createMockAsset();
      const futureTime = new Date();
      futureTime.setHours(futureTime.getHours() + 1);

      const platformOptions = [
        {
          platform: 'instagram',
          scheduled_time: futureTime,
          caption: 'Valid post'
        },
        {
          platform: 'invalid-platform',
          scheduled_time: futureTime,
          caption: 'Invalid platform post'
        }
      ];

      const results = await socialMediaSchedulingService.scheduleMultiplePlatforms(
        mockAsset,
        platformOptions,
        'user-123'
      );

      expect(results).toHaveLength(2);
      expect(results[0].status).toBe('scheduled');
      expect(results[1].status).toBe('failed');
      expect(results[1].error_message).toContain('Unsupported platform');
    });
  });

  describe('Post Management', () => {
    it('should retrieve scheduled posts for an asset', async () => {
      const mockAsset = createMockAsset();
      const futureTime = new Date();
      futureTime.setHours(futureTime.getHours() + 1);

      // Schedule a post first
      await socialMediaSchedulingService.schedulePost(
        mockAsset,
        {
          platform: 'instagram',
          scheduled_time: futureTime,
          caption: 'Test post'
        },
        'user-123'
      );

      const scheduledPosts = socialMediaSchedulingService.getScheduledPosts('test-asset-id');
      
      expect(scheduledPosts.length).toBeGreaterThan(0);
      expect(scheduledPosts[0].asset_id).toBe('test-asset-id');
      expect(scheduledPosts[0].platform).toBe('instagram');
    });

    it('should cancel a scheduled post', async () => {
      const mockAsset = createMockAsset();
      const futureTime = new Date();
      futureTime.setHours(futureTime.getHours() + 1);

      const scheduledPost = await socialMediaSchedulingService.schedulePost(
        mockAsset,
        {
          platform: 'instagram',
          scheduled_time: futureTime,
          caption: 'Test post'
        },
        'user-123'
      );

      const cancelled = await socialMediaSchedulingService.cancelScheduledPost(
        scheduledPost.id,
        'user-123'
      );

      expect(cancelled).toBe(true);
      
      const posts = socialMediaSchedulingService.getScheduledPosts('test-asset-id');
      const cancelledPost = posts.find(p => p.id === scheduledPost.id);
      expect(cancelledPost?.status).toBe('cancelled');
    });
  });

  describe('Platform Recommendations', () => {
    it('should provide platform recommendations for an asset', () => {
      const mockAsset = createMockAsset({
        type: 'reel',
        dimensions: { width: 1080, height: 1920 }
      });

      const recommendations = socialMediaSchedulingService.getPlatformRecommendations(mockAsset);
      
      expect(recommendations.length).toBeGreaterThan(0);
      expect(recommendations[0].score).toBeGreaterThan(0);
      expect(recommendations[0].reasons).toBeDefined();
      
      // TikTok should be highly recommended for reel content
      const tiktokRec = recommendations.find(r => r.platform.id === 'tiktok');
      expect(tiktokRec).toBeDefined();
      expect(tiktokRec?.score).toBeGreaterThan(50);
    });

    it('should recommend Instagram and Facebook for poster content', () => {
      const mockAsset = createMockAsset({
        type: 'poster',
        dimensions: { width: 1080, height: 1080 }
      });

      const recommendations = socialMediaSchedulingService.getPlatformRecommendations(mockAsset);
      
      const instagramRec = recommendations.find(r => r.platform.id === 'instagram');
      const facebookRec = recommendations.find(r => r.platform.id === 'facebook');
      
      expect(instagramRec).toBeDefined();
      expect(facebookRec).toBeDefined();
      expect(instagramRec?.score).toBeGreaterThan(30);
      expect(facebookRec?.score).toBeGreaterThan(30);
    });
  });

  describe('Scheduling Queue', () => {
    it('should return upcoming scheduled posts', async () => {
      const mockAsset = createMockAsset();
      const futureTime = new Date();
      futureTime.setHours(futureTime.getHours() + 2);

      await socialMediaSchedulingService.schedulePost(
        mockAsset,
        {
          platform: 'instagram',
          scheduled_time: futureTime,
          caption: 'Future post'
        },
        'user-123'
      );

      const queue = socialMediaSchedulingService.getSchedulingQueue(10);
      
      expect(queue.length).toBeGreaterThan(0);
      expect(queue[0].status).toBe('scheduled');
      expect(new Date(queue[0].scheduled_time)).toBeInstanceOf(Date);
    });
  });
});