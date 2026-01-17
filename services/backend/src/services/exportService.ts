import { Asset, ExportFormat } from '../models/Asset';
import { AssetType } from '../models/ContentBrief';
import * as fs from 'fs/promises';
import * as path from 'path';

export interface ExportOptions {
  format: ExportFormat;
  quality?: 'draft' | 'print' | 'web';
  dimensions?: { width: number; height: number };
  dpi?: number;
}

export interface ExportResult {
  success: boolean;
  url?: string;
  filePath?: string;
  fileSize?: number;
  error?: string;
  metadata?: Record<string, any>;
}

export interface ExportHistoryEntry {
  id: string;
  asset_id: string;
  format: ExportFormat;
  exported_at: Date;
  file_url: string;
  file_size_bytes: number;
  export_options: ExportOptions;
  user_id: string;
}

class ExportService {
  private exportHistory: Map<string, ExportHistoryEntry[]> = new Map();
  private readonly baseExportPath = process.env.EXPORT_PATH || './exports';

  constructor() {
    this.ensureExportDirectory();
  }

  private async ensureExportDirectory(): Promise<void> {
    try {
      await fs.mkdir(this.baseExportPath, { recursive: true });
    } catch (error) {
      console.error('Failed to create export directory:', error);
    }
  }

  /**
   * Export asset to PNG format with quality preservation
   */
  async exportToPNG(asset: Asset, options: ExportOptions = { format: ExportFormat.PNG }): Promise<ExportResult> {
    try {
      const quality = options.quality || 'web';
      const dimensions = options.dimensions || asset.dimensions || { width: 1920, height: 1080 };
      
      // Generate filename with timestamp
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `${asset.name}_${timestamp}.png`;
      const filePath = path.join(this.baseExportPath, filename);
      
      // For demonstration, create a mock PNG export
      // In production, this would use canvas rendering or image processing library
      const mockPngData = this.generateMockImageData(asset, dimensions, 'PNG');
      await fs.writeFile(filePath, mockPngData);
      
      const stats = await fs.stat(filePath);
      const fileSize = stats.size;
      
      // Generate public URL (would be S3 URL in production)
      const url = `/exports/${filename}`;
      
      // Update asset with export format
      await asset.addExportFormat(ExportFormat.PNG, url);
      
      // Track export history
      this.addToExportHistory(asset.id, {
        id: `export_${Date.now()}`,
        asset_id: asset.id,
        format: ExportFormat.PNG,
        exported_at: new Date(),
        file_url: url,
        file_size_bytes: fileSize,
        export_options: options,
        user_id: asset.creator_id || 'system'
      });
      
      return {
        success: true,
        url,
        filePath,
        fileSize,
        metadata: {
          dimensions,
          quality,
          format: 'PNG'
        }
      };
    } catch (error) {
      console.error('PNG export failed:', error);
      return {
        success: false,
        error: `PNG export failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Export asset to PDF format with print-ready specifications
   */
  async exportToPDF(asset: Asset, options: ExportOptions = { format: ExportFormat.PDF }): Promise<ExportResult> {
    try {
      const quality = options.quality || 'print';
      const dpi = options.dpi || (quality === 'print' ? 300 : 150);
      const dimensions = options.dimensions || asset.dimensions || { width: 8.5 * dpi, height: 11 * dpi }; // Letter size
      
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `${asset.name}_${timestamp}.pdf`;
      const filePath = path.join(this.baseExportPath, filename);
      
      // For demonstration, create a mock PDF export
      // In production, this would use libraries like PDFKit or Puppeteer
      const mockPdfData = this.generateMockPdfData(asset, dimensions, dpi);
      await fs.writeFile(filePath, mockPdfData);
      
      const stats = await fs.stat(filePath);
      const fileSize = stats.size;
      
      const url = `/exports/${filename}`;
      
      await asset.addExportFormat(ExportFormat.PDF, url);
      
      this.addToExportHistory(asset.id, {
        id: `export_${Date.now()}`,
        asset_id: asset.id,
        format: ExportFormat.PDF,
        exported_at: new Date(),
        file_url: url,
        file_size_bytes: fileSize,
        export_options: options,
        user_id: asset.creator_id || 'system'
      });
      
      return {
        success: true,
        url,
        filePath,
        fileSize,
        metadata: {
          dimensions,
          dpi,
          quality,
          format: 'PDF'
        }
      };
    } catch (error) {
      console.error('PDF export failed:', error);
      return {
        success: false,
        error: `PDF export failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Export video content to MP4 format
   */
  async exportToMP4(asset: Asset, options: ExportOptions = { format: ExportFormat.MP4 }): Promise<ExportResult> {
    try {
      if (asset.type !== AssetType.REEL) {
        return {
          success: false,
          error: 'MP4 export is only available for video/reel content'
        };
      }
      
      const quality = options.quality || 'web';
      const dimensions = options.dimensions || { width: 1080, height: 1920 }; // Vertical video
      
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `${asset.name}_${timestamp}.mp4`;
      const filePath = path.join(this.baseExportPath, filename);
      
      // For demonstration, create a mock MP4 export
      // In production, this would use FFmpeg or similar video processing
      const mockMp4Data = this.generateMockVideoData(asset, dimensions);
      await fs.writeFile(filePath, mockMp4Data);
      
      const stats = await fs.stat(filePath);
      const fileSize = stats.size;
      
      const url = `/exports/${filename}`;
      
      await asset.addExportFormat(ExportFormat.MP4, url);
      
      this.addToExportHistory(asset.id, {
        id: `export_${Date.now()}`,
        asset_id: asset.id,
        format: ExportFormat.MP4,
        exported_at: new Date(),
        file_url: url,
        file_size_bytes: fileSize,
        export_options: options,
        user_id: asset.creator_id || 'system'
      });
      
      return {
        success: true,
        url,
        filePath,
        fileSize,
        metadata: {
          dimensions,
          quality,
          format: 'MP4',
          duration: this.getVideoDuration(asset)
        }
      };
    } catch (error) {
      console.error('MP4 export failed:', error);
      return {
        success: false,
        error: `MP4 export failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Export asset in multiple formats
   */
  async exportMultipleFormats(asset: Asset, formats: ExportFormat[], options: Partial<ExportOptions> = {}): Promise<Record<ExportFormat, ExportResult>> {
    const results: Record<ExportFormat, ExportResult> = {} as Record<ExportFormat, ExportResult>;
    
    for (const format of formats) {
      const exportOptions: ExportOptions = { ...options, format };
      
      switch (format) {
        case ExportFormat.PNG:
          results[format] = await this.exportToPNG(asset, exportOptions);
          break;
        case ExportFormat.PDF:
          results[format] = await this.exportToPDF(asset, exportOptions);
          break;
        case ExportFormat.MP4:
          results[format] = await this.exportToMP4(asset, exportOptions);
          break;
        default:
          results[format] = {
            success: false,
            error: `Unsupported export format: ${format}`
          };
      }
    }
    
    return results;
  }

  /**
   * Get export history for an asset
   */
  getExportHistory(assetId: string): ExportHistoryEntry[] {
    return this.exportHistory.get(assetId) || [];
  }

  /**
   * Get export usage statistics
   */
  getExportUsageStats(assetId?: string): Record<string, any> {
    if (assetId) {
      const history = this.getExportHistory(assetId);
      return {
        total_exports: history.length,
        formats_used: [...new Set(history.map(h => h.format))],
        total_size_bytes: history.reduce((sum, h) => sum + h.file_size_bytes, 0),
        last_export: history.length > 0 ? history[history.length - 1].exported_at : null
      };
    }
    
    // Global stats
    let totalExports = 0;
    let totalSize = 0;
    const allFormats = new Set<ExportFormat>();
    
    for (const history of this.exportHistory.values()) {
      totalExports += history.length;
      totalSize += history.reduce((sum, h) => sum + h.file_size_bytes, 0);
      history.forEach(h => allFormats.add(h.format));
    }
    
    return {
      total_exports: totalExports,
      total_assets_exported: this.exportHistory.size,
      formats_used: Array.from(allFormats),
      total_size_bytes: totalSize
    };
  }

  private addToExportHistory(assetId: string, entry: ExportHistoryEntry): void {
    if (!this.exportHistory.has(assetId)) {
      this.exportHistory.set(assetId, []);
    }
    this.exportHistory.get(assetId)!.push(entry);
  }

  private generateMockImageData(asset: Asset, dimensions: { width: number; height: number }, format: string): Buffer {
    // Mock image data - in production, this would render the actual canvas content
    const mockData = JSON.stringify({
      asset_id: asset.id,
      format,
      dimensions,
      content_type: asset.type,
      generated_at: new Date().toISOString(),
      mock_data: true
    });
    return Buffer.from(mockData);
  }

  private generateMockPdfData(asset: Asset, dimensions: { width: number; height: number }, dpi: number): Buffer {
    // Mock PDF data - in production, this would generate actual PDF
    const mockData = JSON.stringify({
      asset_id: asset.id,
      format: 'PDF',
      dimensions,
      dpi,
      content_type: asset.type,
      generated_at: new Date().toISOString(),
      mock_data: true,
      pdf_version: '1.4'
    });
    return Buffer.from(mockData);
  }

  private generateMockVideoData(asset: Asset, dimensions: { width: number; height: number }): Buffer {
    // Mock video data - in production, this would generate actual MP4
    const mockData = JSON.stringify({
      asset_id: asset.id,
      format: 'MP4',
      dimensions,
      content_type: asset.type,
      generated_at: new Date().toISOString(),
      mock_data: true,
      codec: 'h264',
      duration: this.getVideoDuration(asset)
    });
    return Buffer.from(mockData);
  }

  private getVideoDuration(asset: Asset): number {
    // Extract duration from asset metadata or use default
    return asset.metadata?.duration || 15; // Default 15 seconds
  }
}

export const exportService = new ExportService();
export default exportService;