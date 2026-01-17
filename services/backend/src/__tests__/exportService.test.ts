import { ExportFormat } from '../models/Asset';
import { AssetType } from '../models/ContentBrief';

// Mock the models to avoid database dependency
jest.mock('../models/Asset', () => ({
  ExportFormat: {
    PNG: 'png',
    PDF: 'pdf',
    MP4: 'mp4',
    SVG: 'svg',
    JSON: 'json'
  },
  AssetStatus: {
    GENERATING: 'generating',
    DRAFT: 'draft',
    IN_REVIEW: 'in_review',
    APPROVED: 'approved',
    REJECTED: 'rejected',
    PUBLISHED: 'published',
    ARCHIVED: 'archived'
  }
}));

jest.mock('../models/ContentBrief', () => ({
  AssetType: {
    POSTER: 'poster',
    SOCIAL_POST: 'social_post',
    REEL: 'reel',
    EMAIL: 'email'
  }
}));

// Import after mocking
import { exportService } from '../services/exportService';

// Mock Asset for testing
const createMockAsset = (overrides: any = {}): any => {
  const mockAsset = {
    id: 'test-asset-id',
    pack_id: 'test-pack-id',
    name: 'Test Asset',
    type: 'poster',
    content_data: { test: 'data' },
    export_formats: [],
    file_urls: {},
    version: 1,
    status: 'draft',
    dimensions: { width: 1920, height: 1080 },
    metadata: {},
    created_at: new Date(),
    updated_at: new Date(),
    addExportFormat: jest.fn().mockResolvedValue(true),
    isApproved: jest.fn().mockReturnValue(false),
    isPublished: jest.fn().mockReturnValue(false),
    isLocked: jest.fn().mockReturnValue(false),
    updateStatus: jest.fn().mockResolvedValue(true),
    updateComplianceScore: jest.fn().mockResolvedValue(true),
    incrementVersion: jest.fn().mockResolvedValue(true),
    hasComplianceIssues: jest.fn().mockReturnValue(false),
    getComplianceLevel: jest.fn().mockReturnValue('high'),
    ...overrides
  };
  
  return mockAsset;
};

describe('ExportService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('PNG Export', () => {
    it('should export asset to PNG format successfully', async () => {
      const mockAsset = createMockAsset();
      const result = await exportService.exportToPNG(mockAsset);
      
      expect(result.success).toBe(true);
      expect(result.url).toBeDefined();
      expect(result.filePath).toBeDefined();
      expect(result.fileSize).toBeGreaterThan(0);
      expect(result.metadata?.format).toBe('PNG');
    });

    it('should handle custom dimensions for PNG export', async () => {
      const mockAsset = createMockAsset();
      const customDimensions = { width: 800, height: 600 };
      const result = await exportService.exportToPNG(mockAsset, {
        format: ExportFormat.PNG,
        dimensions: customDimensions
      });
      
      expect(result.success).toBe(true);
      expect(result.metadata?.dimensions).toEqual(customDimensions);
    });
  });

  describe('PDF Export', () => {
    it('should export asset to PDF format successfully', async () => {
      const mockAsset = createMockAsset();
      const result = await exportService.exportToPDF(mockAsset);
      
      expect(result.success).toBe(true);
      expect(result.url).toBeDefined();
      expect(result.filePath).toBeDefined();
      expect(result.fileSize).toBeGreaterThan(0);
      expect(result.metadata?.format).toBe('PDF');
    });

    it('should use print quality DPI for PDF export', async () => {
      const mockAsset = createMockAsset();
      const result = await exportService.exportToPDF(mockAsset, {
        format: ExportFormat.PDF,
        quality: 'print',
        dpi: 300
      });
      
      expect(result.success).toBe(true);
      expect(result.metadata?.dpi).toBe(300);
      expect(result.metadata?.quality).toBe('print');
    });
  });

  describe('MP4 Export', () => {
    it('should export reel asset to MP4 format successfully', async () => {
      const reelAsset = createMockAsset({
        type: 'reel',
        metadata: { duration: 15 }
      });
      
      const result = await exportService.exportToMP4(reelAsset);
      
      expect(result.success).toBe(true);
      expect(result.url).toBeDefined();
      expect(result.filePath).toBeDefined();
      expect(result.fileSize).toBeGreaterThan(0);
      expect(result.metadata?.format).toBe('MP4');
      expect(result.metadata?.duration).toBe(15);
    });

    it('should reject MP4 export for non-video assets', async () => {
      const mockAsset = createMockAsset();
      const result = await exportService.exportToMP4(mockAsset);
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('MP4 export is only available for video/reel content');
    });
  });

  describe('Multiple Format Export', () => {
    it('should export asset to multiple formats', async () => {
      const mockAsset = createMockAsset();
      const formats = [ExportFormat.PNG, ExportFormat.PDF];
      const results = await exportService.exportMultipleFormats(mockAsset, formats);
      
      expect(Object.keys(results)).toHaveLength(2);
      expect(results[ExportFormat.PNG].success).toBe(true);
      expect(results[ExportFormat.PDF].success).toBe(true);
    });

    it('should handle mixed success/failure in batch export', async () => {
      const mockAsset = createMockAsset();
      const formats = [ExportFormat.PNG, ExportFormat.MP4]; // MP4 should fail for poster
      const results = await exportService.exportMultipleFormats(mockAsset, formats);
      
      expect(results[ExportFormat.PNG].success).toBe(true);
      expect(results[ExportFormat.MP4].success).toBe(false);
      expect(results[ExportFormat.MP4].error).toBeDefined();
    });
  });

  describe('Export History', () => {
    it('should track export history', async () => {
      const mockAsset = createMockAsset();
      const assetId = 'test-asset-id';
      
      // Perform an export
      await exportService.exportToPNG(mockAsset);
      
      // Check history
      const history = exportService.getExportHistory(assetId);
      expect(history.length).toBeGreaterThan(0);
      
      const lastExport = history[history.length - 1];
      expect(lastExport.asset_id).toBe(assetId);
      expect(lastExport.format).toBe(ExportFormat.PNG);
      expect(lastExport.exported_at).toBeInstanceOf(Date);
    });

    it('should provide usage statistics', async () => {
      const mockAsset = createMockAsset();
      const assetId = 'test-asset-id';
      
      // Perform multiple exports
      await exportService.exportToPNG(mockAsset);
      await exportService.exportToPDF(mockAsset);
      
      const stats = exportService.getExportUsageStats(assetId);
      expect(stats.total_exports).toBeGreaterThanOrEqual(2);
      expect(stats.formats_used).toContain(ExportFormat.PNG);
      expect(stats.formats_used).toContain(ExportFormat.PDF);
      expect(stats.total_size_bytes).toBeGreaterThan(0);
    });
  });

  describe('Error Handling', () => {
    it('should handle export failures gracefully', async () => {
      // Mock a failure scenario
      const invalidAsset = createMockAsset({
        addExportFormat: jest.fn().mockRejectedValue(new Error('Database error'))
      });
      
      const result = await exportService.exportToPNG(invalidAsset);
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('PNG export failed');
    });
  });
});