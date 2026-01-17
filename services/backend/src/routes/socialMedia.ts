import express from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { Asset } from '../models/Asset';
import { socialMediaSchedulingService, SchedulingOptions } from '../services/socialMediaSchedulingService';
import { requireAuth } from '../middleware/auth';
import { checkPermissions } from '../middleware/permissions';

const router = express.Router();

/**
 * Get supported social media platforms
 * GET /api/v1/social-media/platforms
 */
router.get('/social-media/platforms',
  requireAuth,
  async (req, res) => {
    try {
      const platforms = socialMediaSchedulingService.getSupportedPlatforms();
      
      res.json({
        platforms: platforms.map(platform => ({
          id: platform.id,
          name: platform.name,
          display_name: platform.displayName,
          max_characters: platform.maxCharacters,
          supported_formats: platform.supportedFormats,
          aspect_ratios: platform.aspectRatios
        }))
      });
    } catch (error) {
      console.error('Error fetching platforms:', error);
      res.status(500).json({
        error: 'Internal server error fetching platforms'
      });
    }
  }
);

/**
 * Get platform recommendations for an asset
 * GET /api/v1/assets/:assetId/social-media/recommendations
 */
router.get('/assets/:assetId/social-media/recommendations',
  requireAuth,
  [
    param('assetId').isUUID().withMessage('Invalid asset ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          error: 'Validation failed',
          details: errors.array()
        });
      }

      const { assetId } = req.params;

      const asset = await Asset.findByPk(assetId);
      if (!asset) {
        return res.status(404).json({
          error: 'Asset not found'
        });
      }

      const hasPermission = await checkPermissions(req.user!, 'view', 'asset', asset);
      if (!hasPermission) {
        return res.status(403).json({
          error: 'Insufficient permissions to view asset recommendations'
        });
      }

      const recommendations = socialMediaSchedulingService.getPlatformRecommendations(asset);

      res.json({
        asset_id: assetId,
        recommendations: recommendations.map(rec => ({
          platform: {
            id: rec.platform.id,
            name: rec.platform.name,
            display_name: rec.platform.displayName
          },
          compatibility_score: rec.score,
          reasons: rec.reasons
        }))
      });
    } catch (error) {
      console.error('Error getting recommendations:', error);
      res.status(500).json({
        error: 'Internal server error getting recommendations'
      });
    }
  }
);

/**
 * Schedule a post for a specific platform
 * POST /api/v1/assets/:assetId/social-media/schedule
 */
router.post('/assets/:assetId/social-media/schedule',
  requireAuth,
  [
    param('assetId').isUUID().withMessage('Invalid asset ID'),
    body('platform').notEmpty().withMessage('Platform is required'),
    body('scheduled_time').isISO8601().withMessage('Invalid scheduled time format'),
    body('caption').notEmpty().withMessage('Caption is required'),
    body('hashtags').optional().isArray().withMessage('Hashtags must be an array'),
    body('auto_optimize').optional().isBoolean().withMessage('Auto optimize must be boolean')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          error: 'Validation failed',
          details: errors.array()
        });
      }

      const { assetId } = req.params;
      const { platform, scheduled_time, caption, hashtags, auto_optimize } = req.body;

      const asset = await Asset.findByPk(assetId);
      if (!asset) {
        return res.status(404).json({
          error: 'Asset not found'
        });
      }

      const hasPermission = await checkPermissions(req.user!, 'publish', 'asset', asset);
      if (!hasPermission) {
        return res.status(403).json({
          error: 'Insufficient permissions to schedule posts for this asset'
        });
      }

      const options: SchedulingOptions = {
        platform,
        scheduled_time: new Date(scheduled_time),
        caption,
        hashtags,
        auto_optimize
      };

      const scheduledPost = await socialMediaSchedulingService.schedulePost(
        asset, 
        options, 
        req.user!.id
      );

      res.json({
        success: true,
        scheduled_post: {
          id: scheduledPost.id,
          asset_id: scheduledPost.asset_id,
          platform: scheduledPost.platform,
          scheduled_time: scheduledPost.scheduled_time,
          caption: scheduledPost.caption,
          hashtags: scheduledPost.hashtags,
          status: scheduledPost.status,
          created_at: scheduledPost.created_at
        }
      });
    } catch (error) {
      console.error('Error scheduling post:', error);
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Failed to schedule post'
      });
    }
  }
);

/**
 * Schedule posts to multiple platforms
 * POST /api/v1/assets/:assetId/social-media/schedule/batch
 */
router.post('/assets/:assetId/social-media/schedule/batch',
  requireAuth,
  [
    param('assetId').isUUID().withMessage('Invalid asset ID'),
    body('schedules').isArray({ min: 1 }).withMessage('Schedules must be a non-empty array'),
    body('schedules.*.platform').notEmpty().withMessage('Platform is required for each schedule'),
    body('schedules.*.scheduled_time').isISO8601().withMessage('Invalid scheduled time format'),
    body('schedules.*.caption').notEmpty().withMessage('Caption is required for each schedule')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          error: 'Validation failed',
          details: errors.array()
        });
      }

      const { assetId } = req.params;
      const { schedules } = req.body;

      const asset = await Asset.findByPk(assetId);
      if (!asset) {
        return res.status(404).json({
          error: 'Asset not found'
        });
      }

      const hasPermission = await checkPermissions(req.user!, 'publish', 'asset', asset);
      if (!hasPermission) {
        return res.status(403).json({
          error: 'Insufficient permissions to schedule posts for this asset'
        });
      }

      const platformOptions: SchedulingOptions[] = schedules.map((schedule: any) => ({
        platform: schedule.platform,
        scheduled_time: new Date(schedule.scheduled_time),
        caption: schedule.caption,
        hashtags: schedule.hashtags,
        auto_optimize: schedule.auto_optimize
      }));

      const scheduledPosts = await socialMediaSchedulingService.scheduleMultiplePlatforms(
        asset,
        platformOptions,
        req.user!.id
      );

      const successCount = scheduledPosts.filter(post => post.status === 'scheduled').length;

      res.json({
        success: successCount > 0,
        total_schedules: schedules.length,
        successful_schedules: successCount,
        scheduled_posts: scheduledPosts.map(post => ({
          id: post.id,
          platform: post.platform,
          scheduled_time: post.scheduled_time,
          status: post.status,
          error_message: post.error_message
        }))
      });
    } catch (error) {
      console.error('Error batch scheduling posts:', error);
      res.status(500).json({
        error: 'Internal server error during batch scheduling'
      });
    }
  }
);

/**
 * Get scheduled posts for an asset
 * GET /api/v1/assets/:assetId/social-media/scheduled
 */
router.get('/assets/:assetId/social-media/scheduled',
  requireAuth,
  [
    param('assetId').isUUID().withMessage('Invalid asset ID')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          error: 'Validation failed',
          details: errors.array()
        });
      }

      const { assetId } = req.params;

      const asset = await Asset.findByPk(assetId);
      if (!asset) {
        return res.status(404).json({
          error: 'Asset not found'
        });
      }

      const hasPermission = await checkPermissions(req.user!, 'view', 'asset', asset);
      if (!hasPermission) {
        return res.status(403).json({
          error: 'Insufficient permissions to view scheduled posts'
        });
      }

      const scheduledPosts = socialMediaSchedulingService.getScheduledPosts(assetId);

      res.json({
        asset_id: assetId,
        scheduled_posts: scheduledPosts.map(post => ({
          id: post.id,
          platform: post.platform,
          scheduled_time: post.scheduled_time,
          caption: post.caption,
          hashtags: post.hashtags,
          status: post.status,
          created_at: post.created_at,
          published_at: post.published_at,
          error_message: post.error_message,
          engagement_stats: post.engagement_stats
        }))
      });
    } catch (error) {
      console.error('Error fetching scheduled posts:', error);
      res.status(500).json({
        error: 'Internal server error fetching scheduled posts'
      });
    }
  }
);

/**
 * Get user's scheduling queue
 * GET /api/v1/social-media/queue
 */
router.get('/social-media/queue',
  requireAuth,
  [
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          error: 'Validation failed',
          details: errors.array()
        });
      }

      const limit = parseInt(req.query.limit as string) || 50;
      const queue = socialMediaSchedulingService.getSchedulingQueue(limit);

      // Filter to only show user's posts or posts they have permission to view
      const userQueue = queue.filter(post => post.created_by === req.user!.id);

      res.json({
        queue: userQueue.map(post => ({
          id: post.id,
          asset_id: post.asset_id,
          platform: post.platform,
          scheduled_time: post.scheduled_time,
          caption: post.caption.substring(0, 100) + (post.caption.length > 100 ? '...' : ''),
          status: post.status,
          created_at: post.created_at
        })),
        total_upcoming: userQueue.length
      });
    } catch (error) {
      console.error('Error fetching scheduling queue:', error);
      res.status(500).json({
        error: 'Internal server error fetching scheduling queue'
      });
    }
  }
);

/**
 * Cancel a scheduled post
 * DELETE /api/v1/social-media/scheduled/:postId
 */
router.delete('/social-media/scheduled/:postId',
  requireAuth,
  [
    param('postId').notEmpty().withMessage('Post ID is required')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          error: 'Validation failed',
          details: errors.array()
        });
      }

      const { postId } = req.params;

      const cancelled = await socialMediaSchedulingService.cancelScheduledPost(postId, req.user!.id);

      if (!cancelled) {
        return res.status(404).json({
          error: 'Scheduled post not found or cannot be cancelled'
        });
      }

      res.json({
        success: true,
        message: 'Scheduled post cancelled successfully'
      });
    } catch (error) {
      console.error('Error cancelling scheduled post:', error);
      res.status(500).json({
        error: 'Internal server error cancelling scheduled post'
      });
    }
  }
);

/**
 * Update a scheduled post
 * PUT /api/v1/social-media/scheduled/:postId
 */
router.put('/social-media/scheduled/:postId',
  requireAuth,
  [
    param('postId').notEmpty().withMessage('Post ID is required'),
    body('scheduled_time').optional().isISO8601().withMessage('Invalid scheduled time format'),
    body('caption').optional().notEmpty().withMessage('Caption cannot be empty'),
    body('hashtags').optional().isArray().withMessage('Hashtags must be an array')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          error: 'Validation failed',
          details: errors.array()
        });
      }

      const { postId } = req.params;
      const updates = req.body;

      if (updates.scheduled_time) {
        updates.scheduled_time = new Date(updates.scheduled_time);
      }

      const updatedPost = await socialMediaSchedulingService.updateScheduledPost(
        postId,
        updates,
        req.user!.id
      );

      if (!updatedPost) {
        return res.status(404).json({
          error: 'Scheduled post not found or cannot be updated'
        });
      }

      res.json({
        success: true,
        scheduled_post: {
          id: updatedPost.id,
          platform: updatedPost.platform,
          scheduled_time: updatedPost.scheduled_time,
          caption: updatedPost.caption,
          hashtags: updatedPost.hashtags,
          status: updatedPost.status
        }
      });
    } catch (error) {
      console.error('Error updating scheduled post:', error);
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Failed to update scheduled post'
      });
    }
  }
);

export default router;