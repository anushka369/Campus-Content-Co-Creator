import { Op } from 'sequelize';
import AnalyticsEvent, { EventType } from '../models/AnalyticsEvent';
import Asset from '../models/Asset';
import { AssetType } from '../models/ContentBrief';
import { sequelize } from '../config/database';

// Analytics data interfaces
export interface AssetAnalytics {
  asset_id: string;
  view_count: number;
  click_count: number;
  export_count: number;
  share_count: number;
  edit_count: number;
  reuse_count: number;
  engagement_score: number;
  reuse_events: string[];
  last_viewed?: Date;
  created_at: Date;
}

export interface AggregatedAnalytics {
  total_views: number;
  total_clicks: number;
  total_exports: number;
  total_shares: number;
  total_edits: number;
  total_reuses: number;
  unique_users: number;
  avg_engagement_score: number;
  top_assets: AssetAnalytics[];
  analytics_by_type: Record<AssetType, Partial<AssetAnalytics>>;
}

export interface AnalyticsFilters {
  start_date?: Date;
  end_date?: Date;
  asset_type?: AssetType;
  creator_id?: string;
  club_id?: string;
  asset_ids?: string[];
}

/**
 * Analytics Service
 * Handles view count tracking, click tracking, asset reuse tracking, and engagement estimation
 */
class AnalyticsService {
  /**
   * Track an analytics event
   * Requirements: 9.1 - View count and click tracking
   */
  async trackEvent(
    assetId: string,
    eventType: EventType,
    userId?: string,
    clubId?: string,
    eventId?: string,
    metadata: Record<string, any> = {},
    ipAddress?: string,
    userAgent?: string
  ): Promise<AnalyticsEvent> {
    return await AnalyticsEvent.create({
      asset_id: assetId,
      event_type: eventType,
      user_id: userId,
      club_id: clubId,
      event_id: eventId,
      metadata,
      ip_address: ipAddress,
      user_agent: userAgent,
    });
  }

  /**
   * Track a view event
   * Requirements: 9.1 - View count tracking
   */
  async trackView(
    assetId: string,
    userId?: string,
    clubId?: string,
    metadata: Record<string, any> = {}
  ): Promise<AnalyticsEvent> {
    return this.trackEvent(assetId, EventType.VIEW, userId, clubId, undefined, metadata);
  }

  /**
   * Track a click event
   * Requirements: 9.1 - Click tracking
   */
  async trackClick(
    assetId: string,
    userId?: string,
    clubId?: string,
    metadata: Record<string, any> = {}
  ): Promise<AnalyticsEvent> {
    return this.trackEvent(assetId, EventType.CLICK, userId, clubId, undefined, metadata);
  }

  /**
   * Track asset reuse across events
   * Requirements: 9.2 - Asset reuse tracking
   */
  async trackReuse(
    assetId: string,
    eventId: string,
    userId?: string,
    clubId?: string,
    metadata: Record<string, any> = {}
  ): Promise<AnalyticsEvent> {
    return this.trackEvent(assetId, EventType.REUSE, userId, clubId, eventId, metadata);
  }

  /**
   * Get analytics for a specific asset
   * Requirements: 9.1, 9.2 - View counts, click metrics, asset reuse tracking
   */
  async getAssetAnalytics(assetId: string, filters?: AnalyticsFilters): Promise<AssetAnalytics> {
    const whereClause: any = { asset_id: assetId };

    if (filters?.start_date || filters?.end_date) {
      whereClause.created_at = {};
      if (filters.start_date) {
        whereClause.created_at[Op.gte] = filters.start_date;
      }
      if (filters.end_date) {
        whereClause.created_at[Op.lte] = filters.end_date;
      }
    }

    // Get event counts by type
    const eventCounts = await AnalyticsEvent.findAll({
      where: whereClause,
      attributes: [
        'event_type',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
      ],
      group: ['event_type'],
      raw: true,
    }) as any[];

    // Get reuse events
    const reuseEvents = await AnalyticsEvent.findAll({
      where: {
        ...whereClause,
        event_type: EventType.REUSE,
        event_id: { [Op.ne]: null },
      },
      attributes: ['event_id'],
      group: ['event_id'],
      raw: true,
    }) as any[];

    // Get last viewed timestamp
    const lastViewed = await AnalyticsEvent.findOne({
      where: {
        ...whereClause,
        event_type: EventType.VIEW,
      },
      order: [['created_at', 'DESC']],
      attributes: ['created_at'],
      raw: true,
    }) as any;

    // Get asset creation date
    const asset = await Asset.findByPk(assetId, {
      attributes: ['created_at'],
    });

    // Build analytics object
    const analytics: AssetAnalytics = {
      asset_id: assetId,
      view_count: 0,
      click_count: 0,
      export_count: 0,
      share_count: 0,
      edit_count: 0,
      reuse_count: 0,
      engagement_score: 0,
      reuse_events: reuseEvents.map((e: any) => e.event_id),
      last_viewed: lastViewed?.created_at,
      created_at: asset?.created_at || new Date(),
    };

    // Populate counts
    eventCounts.forEach((row: any) => {
      const count = parseInt(row.count, 10);
      switch (row.event_type) {
        case EventType.VIEW:
          analytics.view_count = count;
          break;
        case EventType.CLICK:
          analytics.click_count = count;
          break;
        case EventType.EXPORT:
          analytics.export_count = count;
          break;
        case EventType.SHARE:
          analytics.share_count = count;
          break;
        case EventType.EDIT:
          analytics.edit_count = count;
          break;
        case EventType.REUSE:
          analytics.reuse_count = count;
          break;
      }
    });

    // Calculate engagement score
    analytics.engagement_score = this.calculateEngagementScore(analytics);

    return analytics;
  }

  /**
   * Calculate engagement score based on content characteristics
   * Requirements: 9.3 - Engagement estimation algorithms
   * 
   * Algorithm:
   * - Views: 1 point each (base engagement)
   * - Clicks: 2 points each (active engagement)
   * - Exports: 5 points each (high-value action)
   * - Shares: 8 points each (viral potential)
   * - Edits: 3 points each (customization engagement)
   * - Reuses: 10 points each (highest value - content reused for new events)
   * 
   * Score is normalized to 0-100 scale using logarithmic scaling
   */
  calculateEngagementScore(analytics: Partial<AssetAnalytics>): number {
    const weights = {
      view: 1,
      click: 2,
      export: 5,
      share: 8,
      edit: 3,
      reuse: 10,
    };

    const rawScore =
      (analytics.view_count || 0) * weights.view +
      (analytics.click_count || 0) * weights.click +
      (analytics.export_count || 0) * weights.export +
      (analytics.share_count || 0) * weights.share +
      (analytics.edit_count || 0) * weights.edit +
      (analytics.reuse_count || 0) * weights.reuse;

    // Logarithmic scaling to normalize to 0-100
    // Using log10(rawScore + 1) * 20 to get reasonable distribution
    const normalizedScore = Math.min(100, Math.log10(rawScore + 1) * 20);

    return Math.round(normalizedScore * 10) / 10; // Round to 1 decimal place
  }

  /**
   * Get aggregated analytics across multiple assets
   * Requirements: 9.1, 9.2, 9.3 - Comprehensive analytics
   */
  async getAggregatedAnalytics(filters?: AnalyticsFilters): Promise<AggregatedAnalytics> {
    const whereClause: any = {};

    // Apply filters
    if (filters?.start_date || filters?.end_date) {
      whereClause.created_at = {};
      if (filters.start_date) {
        whereClause.created_at[Op.gte] = filters.start_date;
      }
      if (filters.end_date) {
        whereClause.created_at[Op.lte] = filters.end_date;
      }
    }

    if (filters?.club_id) {
      whereClause.club_id = filters.club_id;
    }

    if (filters?.asset_ids && filters.asset_ids.length > 0) {
      whereClause.asset_id = { [Op.in]: filters.asset_ids };
    }

    // Get total counts by event type
    const eventCounts = await AnalyticsEvent.findAll({
      where: whereClause,
      attributes: [
        'event_type',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
      ],
      group: ['event_type'],
      raw: true,
    }) as any[];

    // Get unique users
    const uniqueUsers = await AnalyticsEvent.count({
      where: whereClause,
      distinct: true,
      col: 'user_id',
    });

    // Build aggregated analytics
    const aggregated: AggregatedAnalytics = {
      total_views: 0,
      total_clicks: 0,
      total_exports: 0,
      total_shares: 0,
      total_edits: 0,
      total_reuses: 0,
      unique_users: uniqueUsers,
      avg_engagement_score: 0,
      top_assets: [],
      analytics_by_type: {} as Record<AssetType, Partial<AssetAnalytics>>,
    };

    // Populate counts
    eventCounts.forEach((row: any) => {
      const count = parseInt(row.count, 10);
      switch (row.event_type) {
        case EventType.VIEW:
          aggregated.total_views = count;
          break;
        case EventType.CLICK:
          aggregated.total_clicks = count;
          break;
        case EventType.EXPORT:
          aggregated.total_exports = count;
          break;
        case EventType.SHARE:
          aggregated.total_shares = count;
          break;
        case EventType.EDIT:
          aggregated.total_edits = count;
          break;
        case EventType.REUSE:
          aggregated.total_reuses = count;
          break;
      }
    });

    // Get top assets by engagement
    const assetIds = await AnalyticsEvent.findAll({
      where: whereClause,
      attributes: ['asset_id'],
      group: ['asset_id'],
      raw: true,
    }) as any[];

    const topAssets: AssetAnalytics[] = [];
    for (const { asset_id } of assetIds) {
      const analytics = await this.getAssetAnalytics(asset_id, filters);
      topAssets.push(analytics);
    }

    // Sort by engagement score and take top 10
    topAssets.sort((a, b) => b.engagement_score - a.engagement_score);
    aggregated.top_assets = topAssets.slice(0, 10);

    // Calculate average engagement score
    if (topAssets.length > 0) {
      const totalEngagement = topAssets.reduce((sum, a) => sum + a.engagement_score, 0);
      aggregated.avg_engagement_score = Math.round((totalEngagement / topAssets.length) * 10) / 10;
    }

    // Get analytics by asset type
    if (filters?.asset_type) {
      const assetsOfType = await Asset.findAll({
        where: { type: filters.asset_type },
        attributes: ['id'],
        raw: true,
      }) as any[];

      const assetIdsOfType = assetsOfType.map((a: any) => a.id);
      const typeAnalytics = await this.getAggregatedAnalytics({
        ...filters,
        asset_ids: assetIdsOfType,
      });

      aggregated.analytics_by_type[filters.asset_type] = {
        view_count: typeAnalytics.total_views,
        click_count: typeAnalytics.total_clicks,
        export_count: typeAnalytics.total_exports,
        share_count: typeAnalytics.total_shares,
        edit_count: typeAnalytics.total_edits,
        reuse_count: typeAnalytics.total_reuses,
        engagement_score: typeAnalytics.avg_engagement_score,
      };
    }

    return aggregated;
  }

  /**
   * Generate simulated metrics for demonstration
   * Requirements: 9.4 - Simulated metrics when data unavailable
   */
  generateSimulatedMetrics(assetId: string, assetType: AssetType): AssetAnalytics {
    // Generate realistic-looking simulated data based on asset type
    const baseMultiplier: Record<AssetType, number> = {
      [AssetType.POSTER]: 1.5,
      [AssetType.SOCIAL_POST]: 2.0,
      [AssetType.REEL]: 2.5,
      [AssetType.EMAIL_COPY]: 1.0,
    };

    const multiplier = baseMultiplier[assetType] || 1.0;
    const randomFactor = 0.5 + Math.random();

    const simulatedData: AssetAnalytics = {
      asset_id: assetId,
      view_count: Math.floor(50 * multiplier * randomFactor),
      click_count: Math.floor(20 * multiplier * randomFactor),
      export_count: Math.floor(5 * multiplier * randomFactor),
      share_count: Math.floor(3 * multiplier * randomFactor),
      edit_count: Math.floor(8 * multiplier * randomFactor),
      reuse_count: Math.floor(2 * multiplier * randomFactor),
      engagement_score: 0,
      reuse_events: [],
      created_at: new Date(),
    };

    simulatedData.engagement_score = this.calculateEngagementScore(simulatedData);

    return simulatedData;
  }

  /**
   * Get analytics with fallback to simulated data
   * Requirements: 9.4 - Fallback to simulated metrics
   */
  async getAssetAnalyticsWithFallback(assetId: string, filters?: AnalyticsFilters): Promise<AssetAnalytics> {
    const analytics = await this.getAssetAnalytics(assetId, filters);

    // If no real data exists, generate simulated data
    if (
      analytics.view_count === 0 &&
      analytics.click_count === 0 &&
      analytics.export_count === 0 &&
      analytics.share_count === 0 &&
      analytics.edit_count === 0 &&
      analytics.reuse_count === 0
    ) {
      const asset = await Asset.findByPk(assetId);
      if (asset) {
        return this.generateSimulatedMetrics(assetId, asset.type);
      }
    }

    return analytics;
  }
}

export default new AnalyticsService();
