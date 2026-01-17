import { Asset } from '../models/Asset';

export interface SocialMediaPlatform {
  id: string;
  name: string;
  displayName: string;
  maxCharacters?: number;
  supportedFormats: string[];
  aspectRatios: { width: number; height: number; name: string }[];
}

export interface ScheduledPost {
  id: string;
  asset_id: string;
  platform: string;
  scheduled_time: Date;
  caption: string;
  hashtags: string[];
  status: 'scheduled' | 'published' | 'failed' | 'cancelled';
  created_by: string;
  created_at: Date;
  published_at?: Date;
  error_message?: string;
  engagement_stats?: {
    likes: number;
    shares: number;
    comments: number;
    views: number;
  };
}

export interface SchedulingOptions {
  platform: string;
  scheduled_time: Date;
  caption: string;
  hashtags?: string[];
  auto_optimize?: boolean;
}

class SocialMediaSchedulingService {
  private scheduledPosts: Map<string, ScheduledPost[]> = new Map();
  private platforms: Map<string, SocialMediaPlatform> = new Map();

  constructor() {
    this.initializePlatforms();
  }

  private initializePlatforms(): void {
    // Initialize supported social media platforms
    const platforms: SocialMediaPlatform[] = [
      {
        id: 'instagram',
        name: 'instagram',
        displayName: 'Instagram',
        maxCharacters: 2200,
        supportedFormats: ['png', 'jpg', 'mp4'],
        aspectRatios: [
          { width: 1, height: 1, name: 'Square' },
          { width: 4, height: 5, name: 'Portrait' },
          { width: 16, height: 9, name: 'Landscape' },
          { width: 9, height: 16, name: 'Story' }
        ]
      },
      {
        id: 'facebook',
        name: 'facebook',
        displayName: 'Facebook',
        maxCharacters: 63206,
        supportedFormats: ['png', 'jpg', 'mp4', 'pdf'],
        aspectRatios: [
          { width: 16, height: 9, name: 'Landscape' },
          { width: 1, height: 1, name: 'Square' },
          { width: 4, height: 5, name: 'Portrait' }
        ]
      },
      {
        id: 'twitter',
        name: 'twitter',
        displayName: 'Twitter/X',
        maxCharacters: 280,
        supportedFormats: ['png', 'jpg', 'mp4'],
        aspectRatios: [
          { width: 16, height: 9, name: 'Landscape' },
          { width: 1, height: 1, name: 'Square' },
          { width: 2, height: 1, name: 'Header' }
        ]
      },
      {
        id: 'linkedin',
        name: 'linkedin',
        displayName: 'LinkedIn',
        maxCharacters: 3000,
        supportedFormats: ['png', 'jpg', 'mp4', 'pdf'],
        aspectRatios: [
          { width: 16, height: 9, name: 'Landscape' },
          { width: 1, height: 1, name: 'Square' },
          { width: 4, height: 5, name: 'Portrait' }
        ]
      },
      {
        id: 'tiktok',
        name: 'tiktok',
        displayName: 'TikTok',
        maxCharacters: 150,
        supportedFormats: ['mp4'],
        aspectRatios: [
          { width: 9, height: 16, name: 'Vertical' }
        ]
      }
    ];

    platforms.forEach(platform => {
      this.platforms.set(platform.id, platform);
    });
  }

  /**
   * Get all supported social media platforms
   */
  getSupportedPlatforms(): SocialMediaPlatform[] {
    return Array.from(this.platforms.values());
  }

  /**
   * Get platform-specific information
   */
  getPlatform(platformId: string): SocialMediaPlatform | undefined {
    return this.platforms.get(platformId);
  }

  /**
   * Schedule a post for a specific platform
   */
  async schedulePost(asset: Asset, options: SchedulingOptions, userId: string): Promise<ScheduledPost> {
    const platform = this.platforms.get(options.platform);
    if (!platform) {
      throw new Error(`Unsupported platform: ${options.platform}`);
    }

    // Validate asset format compatibility
    const assetFormat = this.getAssetFormat(asset);
    if (!platform.supportedFormats.includes(assetFormat)) {
      throw new Error(`Asset format ${assetFormat} not supported by ${platform.displayName}`);
    }

    // Validate caption length
    if (platform.maxCharacters && options.caption.length > platform.maxCharacters) {
      throw new Error(`Caption exceeds ${platform.displayName} character limit of ${platform.maxCharacters}`);
    }

    // Validate scheduled time (must be in the future)
    if (options.scheduled_time <= new Date()) {
      throw new Error('Scheduled time must be in the future');
    }

    // Create scheduled post
    const scheduledPost: ScheduledPost = {
      id: `post_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      asset_id: asset.id,
      platform: options.platform,
      scheduled_time: options.scheduled_time,
      caption: options.caption,
      hashtags: options.hashtags || [],
      status: 'scheduled',
      created_by: userId,
      created_at: new Date()
    };

    // Auto-optimize if requested
    if (options.auto_optimize) {
      scheduledPost.caption = this.optimizeCaptionForPlatform(options.caption, platform);
      scheduledPost.hashtags = this.optimizeHashtagsForPlatform(options.hashtags || [], platform);
    }

    // Store scheduled post
    if (!this.scheduledPosts.has(asset.id)) {
      this.scheduledPosts.set(asset.id, []);
    }
    this.scheduledPosts.get(asset.id)!.push(scheduledPost);

    // In a real implementation, this would integrate with platform APIs
    // For demo purposes, we'll simulate the scheduling
    this.simulateScheduling(scheduledPost);

    return scheduledPost;
  }

  /**
   * Schedule posts to multiple platforms
   */
  async scheduleMultiplePlatforms(
    asset: Asset, 
    platformOptions: SchedulingOptions[], 
    userId: string
  ): Promise<ScheduledPost[]> {
    const results: ScheduledPost[] = [];
    
    for (const options of platformOptions) {
      try {
        const scheduledPost = await this.schedulePost(asset, options, userId);
        results.push(scheduledPost);
      } catch (error) {
        // Create a failed post entry for tracking
        const failedPost: ScheduledPost = {
          id: `failed_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          asset_id: asset.id,
          platform: options.platform,
          scheduled_time: options.scheduled_time,
          caption: options.caption,
          hashtags: options.hashtags || [],
          status: 'failed',
          created_by: userId,
          created_at: new Date(),
          error_message: error instanceof Error ? error.message : 'Unknown error'
        };
        results.push(failedPost);
      }
    }
    
    return results;
  }

  /**
   * Get scheduled posts for an asset
   */
  getScheduledPosts(assetId: string): ScheduledPost[] {
    return this.scheduledPosts.get(assetId) || [];
  }

  /**
   * Get all scheduled posts for a user
   */
  getUserScheduledPosts(userId: string): ScheduledPost[] {
    const userPosts: ScheduledPost[] = [];
    
    for (const posts of this.scheduledPosts.values()) {
      userPosts.push(...posts.filter(post => post.created_by === userId));
    }
    
    return userPosts.sort((a, b) => a.scheduled_time.getTime() - b.scheduled_time.getTime());
  }

  /**
   * Cancel a scheduled post
   */
  async cancelScheduledPost(postId: string, userId: string): Promise<boolean> {
    for (const posts of this.scheduledPosts.values()) {
      const postIndex = posts.findIndex(post => post.id === postId && post.created_by === userId);
      if (postIndex !== -1) {
        const post = posts[postIndex];
        if (post.status === 'scheduled') {
          post.status = 'cancelled';
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Update a scheduled post
   */
  async updateScheduledPost(
    postId: string, 
    updates: Partial<SchedulingOptions>, 
    userId: string
  ): Promise<ScheduledPost | null> {
    for (const posts of this.scheduledPosts.values()) {
      const post = posts.find(p => p.id === postId && p.created_by === userId);
      if (post && post.status === 'scheduled') {
        if (updates.scheduled_time) {
          if (updates.scheduled_time <= new Date()) {
            throw new Error('Scheduled time must be in the future');
          }
          post.scheduled_time = updates.scheduled_time;
        }
        if (updates.caption !== undefined) {
          const platform = this.platforms.get(post.platform);
          if (platform?.maxCharacters && updates.caption.length > platform.maxCharacters) {
            throw new Error(`Caption exceeds ${platform.displayName} character limit`);
          }
          post.caption = updates.caption;
        }
        if (updates.hashtags !== undefined) {
          post.hashtags = updates.hashtags;
        }
        return post;
      }
    }
    return null;
  }

  /**
   * Get scheduling queue (upcoming posts)
   */
  getSchedulingQueue(limit: number = 50): ScheduledPost[] {
    const allPosts: ScheduledPost[] = [];
    
    for (const posts of this.scheduledPosts.values()) {
      allPosts.push(...posts.filter(post => 
        post.status === 'scheduled' && post.scheduled_time > new Date()
      ));
    }
    
    return allPosts
      .sort((a, b) => a.scheduled_time.getTime() - b.scheduled_time.getTime())
      .slice(0, limit);
  }

  /**
   * Get platform recommendations for an asset
   */
  getPlatformRecommendations(asset: Asset): { platform: SocialMediaPlatform; score: number; reasons: string[] }[] {
    const recommendations: { platform: SocialMediaPlatform; score: number; reasons: string[] }[] = [];
    
    for (const platform of this.platforms.values()) {
      const assetFormat = this.getAssetFormat(asset);
      let score = 0;
      const reasons: string[] = [];
      
      // Format compatibility
      if (platform.supportedFormats.includes(assetFormat)) {
        score += 30;
        reasons.push(`Supports ${assetFormat.toUpperCase()} format`);
      }
      
      // Asset type compatibility
      if (asset.type === 'reel' && platform.id === 'tiktok') {
        score += 40;
        reasons.push('Optimized for video content');
      } else if (asset.type === 'poster' && ['instagram', 'facebook'].includes(platform.id)) {
        score += 35;
        reasons.push('Great for visual content');
      } else if (asset.type === 'social_post') {
        score += 25;
        reasons.push('Designed for social media');
      }
      
      // Aspect ratio compatibility
      if (asset.dimensions) {
        const assetRatio = asset.dimensions.width / asset.dimensions.height;
        const compatibleRatio = platform.aspectRatios.find(ratio => {
          const platformRatio = ratio.width / ratio.height;
          return Math.abs(assetRatio - platformRatio) < 0.1;
        });
        if (compatibleRatio) {
          score += 20;
          reasons.push(`Matches ${compatibleRatio.name} aspect ratio`);
        }
      }
      
      // Platform-specific bonuses
      if (platform.id === 'linkedin' && asset.metadata?.professional) {
        score += 15;
        reasons.push('Professional content platform');
      }
      
      recommendations.push({ platform, score, reasons });
    }
    
    return recommendations
      .filter(rec => rec.score > 0)
      .sort((a, b) => b.score - a.score);
  }

  private getAssetFormat(asset: Asset): string {
    // Determine format from asset export formats or type
    if (asset.export_formats.length > 0) {
      return asset.export_formats[0];
    }
    
    // Default formats based on asset type
    switch (asset.type) {
      case 'reel':
        return 'mp4';
      case 'poster':
      case 'social_post':
        return 'png';
      default:
        return 'png';
    }
  }

  private optimizeCaptionForPlatform(caption: string, platform: SocialMediaPlatform): string {
    if (!platform.maxCharacters) return caption;
    
    if (caption.length <= platform.maxCharacters) return caption;
    
    // Truncate and add ellipsis
    const truncated = caption.substring(0, platform.maxCharacters - 3) + '...';
    return truncated;
  }

  private optimizeHashtagsForPlatform(hashtags: string[], platform: SocialMediaPlatform): string[] {
    // Platform-specific hashtag optimization
    switch (platform.id) {
      case 'instagram':
        return hashtags.slice(0, 30); // Instagram allows up to 30 hashtags
      case 'twitter':
        return hashtags.slice(0, 2); // Twitter works better with fewer hashtags
      case 'linkedin':
        return hashtags.slice(0, 5); // LinkedIn recommends 3-5 hashtags
      default:
        return hashtags.slice(0, 10);
    }
  }

  private simulateScheduling(post: ScheduledPost): void {
    // Simulate the scheduling process
    setTimeout(() => {
      // In a real implementation, this would call the platform API
      // For demo purposes, we'll randomly succeed or fail
      const success = Math.random() > 0.1; // 90% success rate
      
      if (success) {
        post.status = 'published';
        post.published_at = new Date();
        
        // Simulate engagement stats after some time
        setTimeout(() => {
          post.engagement_stats = {
            likes: Math.floor(Math.random() * 100),
            shares: Math.floor(Math.random() * 20),
            comments: Math.floor(Math.random() * 15),
            views: Math.floor(Math.random() * 500)
          };
        }, 5000);
      } else {
        post.status = 'failed';
        post.error_message = 'Simulated API failure - please retry';
      }
    }, Math.max(0, post.scheduled_time.getTime() - Date.now()));
  }
}

export const socialMediaSchedulingService = new SocialMediaSchedulingService();
export default socialMediaSchedulingService;