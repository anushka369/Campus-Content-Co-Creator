import express from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { Asset, ExportFormat } from '../models/Asset';
import { exportService, ExportOptions } from '../services/exportService';
import { requireAuth } from '../middleware/auth';
import { checkPermissions } from '../middleware/permissions';

const router = express.Router();

/**
 * Export asset to specific format
 * POST /api/v1/assets/:assetId/export
 */
router.post('/assets/:assetId/export',
  requireAuth,
  [
    param('assetId').isUUID().withMessage('Invalid asset ID'),
    body('format').isIn(Object.values(ExportFormat)).withMessage('Invalid export format'),
    body('quality').optional().isIn(['draft', 'print', 'web']).withMessage('Invalid quality setting'),
    body('dimensions').optional().isObject().withMessage('Dimensions must be an object'),
    body('dimensions.width').optional().isInt({ min: 1 }).withMessage('Width must be positive integer'),
    body('dimensions.height').optional().isInt({ min: 1 }).withMessage('Height must be positive integer'),
    body('dpi').optional().isInt({ min: 72, max: 600 }).withMessage('DPI must be between 72 and 600')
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
      const { format, quality, dimensions, dpi } = req.body;

      // Find the asset
      const asset = await Asset.findByPk(assetId);
      if (!asset) {
        return res.status(404).json({
          error: 'Asset not found'
        });
      }

      // Check permissions - user must be able to view the asset
      const hasPermission = await checkPermissions(req.user!, 'view', 'asset', asset);
      if (!hasPermission) {
        return res.status(403).json({
          error: 'Insufficient permissions to export this asset'
        });
      }

      // Prepare export options
      const options: ExportOptions = {
        format: format as ExportFormat,
        quality,
        dimensions,
        dpi
      };

      // Perform export based on format
      let result;
      switch (format) {
        case ExportFormat.PNG:
          result = await exportService.exportToPNG(asset, options);
          break;
        case ExportFormat.PDF:
          result = await exportService.exportToPDF(asset, options);
          break;
        case ExportFormat.MP4:
          result = await exportService.exportToMP4(asset, options);
          break;
        default:
          return res.status(400).json({
            error: `Unsupported export format: ${format}`
          });
      }

      if (!result.success) {
        return res.status(500).json({
          error: 'Export failed',
          details: result.error
        });
      }

      res.json({
        success: true,
        export: {
          asset_id: assetId,
          format,
          url: result.url,
          file_size: result.fileSize,
          metadata: result.metadata
        }
      });
    } catch (error) {
      console.error('Export error:', error);
      res.status(500).json({
        error: 'Internal server error during export'
      });
    }
  }
);

/**
 * Export asset to multiple formats
 * POST /api/v1/assets/:assetId/export/batch
 */
router.post('/assets/:assetId/export/batch',
  requireAuth,
  [
    param('assetId').isUUID().withMessage('Invalid asset ID'),
    body('formats').isArray({ min: 1 }).withMessage('Formats must be a non-empty array'),
    body('formats.*').isIn(Object.values(ExportFormat)).withMessage('Invalid export format'),
    body('quality').optional().isIn(['draft', 'print', 'web']).withMessage('Invalid quality setting'),
    body('dimensions').optional().isObject().withMessage('Dimensions must be an object')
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
      const { formats, quality, dimensions, dpi } = req.body;

      const asset = await Asset.findByPk(assetId);
      if (!asset) {
        return res.status(404).json({
          error: 'Asset not found'
        });
      }

      const hasPermission = await checkPermissions(req.user!, 'view', 'asset', asset);
      if (!hasPermission) {
        return res.status(403).json({
          error: 'Insufficient permissions to export this asset'
        });
      }

      const options = { quality, dimensions, dpi };
      const results = await exportService.exportMultipleFormats(asset, formats, options);

      const exports = Object.entries(results).map(([format, result]) => ({
        format,
        success: result.success,
        url: result.url,
        file_size: result.fileSize,
        error: result.error,
        metadata: result.metadata
      }));

      const successCount = exports.filter(e => e.success).length;

      res.json({
        success: successCount > 0,
        total_formats: formats.length,
        successful_exports: successCount,
        exports
      });
    } catch (error) {
      console.error('Batch export error:', error);
      res.status(500).json({
        error: 'Internal server error during batch export'
      });
    }
  }
);

/**
 * Get export history for an asset
 * GET /api/v1/assets/:assetId/exports
 */
router.get('/assets/:assetId/exports',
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
          error: 'Insufficient permissions to view export history'
        });
      }

      const history = exportService.getExportHistory(assetId);
      const stats = exportService.getExportUsageStats(assetId);

      res.json({
        asset_id: assetId,
        export_history: history,
        usage_stats: stats
      });
    } catch (error) {
      console.error('Export history error:', error);
      res.status(500).json({
        error: 'Internal server error retrieving export history'
      });
    }
  }
);

/**
 * Get available export formats for an asset
 * GET /api/v1/assets/:assetId/export/formats
 */
router.get('/assets/:assetId/export/formats',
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
          error: 'Insufficient permissions to view asset formats'
        });
      }

      // Determine available formats based on asset type
      const availableFormats = [ExportFormat.PNG, ExportFormat.PDF];
      if (asset.type === 'reel') {
        availableFormats.push(ExportFormat.MP4);
      }

      const formatDetails = availableFormats.map(format => ({
        format,
        description: this.getFormatDescription(format),
        recommended_quality: this.getRecommendedQuality(format, asset.type),
        max_dimensions: this.getMaxDimensions(format)
      }));

      res.json({
        asset_id: assetId,
        asset_type: asset.type,
        available_formats: formatDetails,
        current_exports: asset.export_formats
      });
    } catch (error) {
      console.error('Export formats error:', error);
      res.status(500).json({
        error: 'Internal server error retrieving export formats'
      });
    }
  }
);

/**
 * Get global export usage statistics
 * GET /api/v1/exports/stats
 */
router.get('/exports/stats',
  requireAuth,
  async (req, res) => {
    try {
      // Only allow admins to view global stats
      if (req.user?.role !== 'Club_Admin') {
        return res.status(403).json({
          error: 'Insufficient permissions to view global export statistics'
        });
      }

      const stats = exportService.getExportUsageStats();

      res.json({
        global_export_stats: stats,
        generated_at: new Date().toISOString()
      });
    } catch (error) {
      console.error('Export stats error:', error);
      res.status(500).json({
        error: 'Internal server error retrieving export statistics'
      });
    }
  }
);

// Helper functions for format information
function getFormatDescription(format: ExportFormat): string {
  switch (format) {
    case ExportFormat.PNG:
      return 'High-quality raster image format, ideal for web and digital use';
    case ExportFormat.PDF:
      return 'Print-ready vector format, perfect for professional printing';
    case ExportFormat.MP4:
      return 'Compressed video format, optimized for social media sharing';
    default:
      return 'Unknown format';
  }
}

function getRecommendedQuality(format: ExportFormat, assetType: string): string {
  if (format === ExportFormat.PDF) return 'print';
  if (format === ExportFormat.MP4) return 'web';
  return assetType === 'poster' ? 'print' : 'web';
}

function getMaxDimensions(format: ExportFormat): { width: number; height: number } {
  switch (format) {
    case ExportFormat.PNG:
      return { width: 4096, height: 4096 };
    case ExportFormat.PDF:
      return { width: 14400, height: 14400 }; // 48" at 300 DPI
    case ExportFormat.MP4:
      return { width: 1920, height: 1920 };
    default:
      return { width: 1920, height: 1080 };
  }
}

export default router;