import { Router, Request, Response } from 'express';
import { body, query, param, validationResult } from 'express-validator';
import analyticsService from '../services/analyticsService';
import { EventType } from '../models/AnalyticsEvent';
import { AssetType } from '../models/ContentBrief';
import { authenticateToken } from '../middleware/auth';

const router = Router();

/**
 * Track an analytics event
 * POST /api/v1/analytics/track
 */
router.post(
  '/track',
  [
    body('asset_id').isUUID().withMessage('Valid asset_id is required'),
    body('event_type')
      .isIn(Object.values(EventType))
      .withMessage('Valid event_type is required'),
    body('event_id').optional().isString(),
    body('metadata').optional().isObject(),
  ],
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { asset_id, event_type, event_id, metadata } = req.body;
      const user_id = (req as any).user?.id;
      const club_id = (req as any).user?.club_id;
      const ip_address = req.ip;
      const user_agent = req.get('user-agent');

      const event = await analyticsService.trackEvent(
        asset_id,
        event_type,
        user_id,
        club_id,
        event_id,
        metadata || {},
        ip_address,
        user_agent
      );

      res.status(201).json({
        success: true,
        data: event,
      });
    } catch (error: any) {
      console.error('Error tracking analytics event:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to track analytics event',
        message: error.message,
      });
    }
  }
);

/**
 * Track a view event
 * POST /api/v1/analytics/view/:assetId
 */
router.post(
  '/view/:assetId',
  [param('assetId').isUUID().withMessage('Valid asset ID is required')],
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { assetId } = req.params;
      const user_id = (req as any).user?.id;
      const club_id = (req as any).user?.club_id;
      const metadata = req.body.metadata || {};

      const event = await analyticsService.trackView(assetId, user_id, club_id, metadata);

      res.status(201).json({
        success: true,
        data: event,
      });
    } catch (error: any) {
      console.error('Error tracking view:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to track view',
        message: error.message,
      });
    }
  }
);

/**
 * Track a click event
 * POST /api/v1/analytics/click/:assetId
 */
router.post(
  '/click/:assetId',
  [param('assetId').isUUID().withMessage('Valid asset ID is required')],
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { assetId } = req.params;
      const user_id = (req as any).user?.id;
      const club_id = (req as any).user?.club_id;
      const metadata = req.body.metadata || {};

      const event = await analyticsService.trackClick(assetId, user_id, club_id, metadata);

      res.status(201).json({
        success: true,
        data: event,
      });
    } catch (error: any) {
      console.error('Error tracking click:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to track click',
        message: error.message,
      });
    }
  }
);

/**
 * Track asset reuse
 * POST /api/v1/analytics/reuse/:assetId
 */
router.post(
  '/reuse/:assetId',
  [
    param('assetId').isUUID().withMessage('Valid asset ID is required'),
    body('event_id').notEmpty().withMessage('Event ID is required for reuse tracking'),
  ],
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { assetId } = req.params;
      const { event_id } = req.body;
      const user_id = (req as any).user?.id;
      const club_id = (req as any).user?.club_id;
      const metadata = req.body.metadata || {};

      const event = await analyticsService.trackReuse(
        assetId,
        event_id,
        user_id,
        club_id,
        metadata
      );

      res.status(201).json({
        success: true,
        data: event,
      });
    } catch (error: any) {
      console.error('Error tracking reuse:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to track reuse',
        message: error.message,
      });
    }
  }
);

/**
 * Get analytics for a specific asset
 * GET /api/v1/analytics/asset/:assetId
 */
router.get(
  '/asset/:assetId',
  authenticateToken,
  [
    param('assetId').isUUID().withMessage('Valid asset ID is required'),
    query('start_date').optional().isISO8601().withMessage('Valid start_date is required'),
    query('end_date').optional().isISO8601().withMessage('Valid end_date is required'),
    query('use_simulated')
      .optional()
      .isBoolean()
      .withMessage('use_simulated must be a boolean'),
  ],
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { assetId } = req.params;
      const { start_date, end_date, use_simulated } = req.query;

      const filters: any = {};
      if (start_date) filters.start_date = new Date(start_date as string);
      if (end_date) filters.end_date = new Date(end_date as string);

      let analytics;
      if (use_simulated === 'true') {
        analytics = await analyticsService.getAssetAnalyticsWithFallback(assetId, filters);
      } else {
        analytics = await analyticsService.getAssetAnalytics(assetId, filters);
      }

      res.json({
        success: true,
        data: analytics,
      });
    } catch (error: any) {
      console.error('Error fetching asset analytics:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch asset analytics',
        message: error.message,
      });
    }
  }
);

/**
 * Get aggregated analytics
 * GET /api/v1/analytics/aggregated
 */
router.get(
  '/aggregated',
  authenticateToken,
  [
    query('start_date').optional().isISO8601().withMessage('Valid start_date is required'),
    query('end_date').optional().isISO8601().withMessage('Valid end_date is required'),
    query('asset_type')
      .optional()
      .isIn(Object.values(AssetType))
      .withMessage('Valid asset_type is required'),
    query('creator_id').optional().isUUID().withMessage('Valid creator_id is required'),
    query('club_id').optional().isUUID().withMessage('Valid club_id is required'),
  ],
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { start_date, end_date, asset_type, creator_id, club_id } = req.query;

      const filters: any = {};
      if (start_date) filters.start_date = new Date(start_date as string);
      if (end_date) filters.end_date = new Date(end_date as string);
      if (asset_type) filters.asset_type = asset_type as AssetType;
      if (creator_id) filters.creator_id = creator_id as string;
      if (club_id) filters.club_id = club_id as string;

      const analytics = await analyticsService.getAggregatedAnalytics(filters);

      res.json({
        success: true,
        data: analytics,
      });
    } catch (error: any) {
      console.error('Error fetching aggregated analytics:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch aggregated analytics',
        message: error.message,
      });
    }
  }
);

export default router;
