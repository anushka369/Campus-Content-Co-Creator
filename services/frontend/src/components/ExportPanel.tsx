'use client';

import React, { useState, useEffect } from 'react';
import axios from 'axios';

export interface ExportFormat {
  PNG = 'png';
  PDF = 'pdf';
  MP4 = 'mp4';
}

export interface ExportOptions {
  format: string;
  quality?: 'draft' | 'print' | 'web';
  dimensions?: { width: number; height: number };
  dpi?: number;
}

export interface ExportHistoryEntry {
  id: string;
  format: string;
  exported_at: string;
  file_url: string;
  file_size_bytes: number;
  export_options: ExportOptions;
}

interface ExportPanelProps {
  assetId: string;
  assetType: string;
  onExportComplete?: (result: any) => void;
}

const ExportPanel: React.FC<ExportPanelProps> = ({ assetId, assetType, onExportComplete }) => {
  const [selectedFormat, setSelectedFormat] = useState<string>('png');
  const [quality, setQuality] = useState<'draft' | 'print' | 'web'>('web');
  const [customDimensions, setCustomDimensions] = useState({ width: 1920, height: 1080 });
  const [useCustomDimensions, setUseCustomDimensions] = useState(false);
  const [dpi, setDpi] = useState(150);
  const [isExporting, setIsExporting] = useState(false);
  const [exportHistory, setExportHistory] = useState<ExportHistoryEntry[]>([]);
  const [availableFormats, setAvailableFormats] = useState<string[]>(['png', 'pdf']);
  const [exportProgress, setExportProgress] = useState<string>('');

  useEffect(() => {
    loadAvailableFormats();
    loadExportHistory();
  }, [assetId]);

  const loadAvailableFormats = async () => {
    try {
      const response = await axios.get(`/api/v1/assets/${assetId}/export/formats`);
      const formats = response.data.available_formats.map((f: any) => f.format);
      setAvailableFormats(formats);
      
      // Add MP4 for video content
      if (assetType === 'reel' && !formats.includes('mp4')) {
        setAvailableFormats([...formats, 'mp4']);
      }
    } catch (error) {
      console.error('Failed to load available formats:', error);
    }
  };

  const loadExportHistory = async () => {
    try {
      const response = await axios.get(`/api/v1/assets/${assetId}/exports`);
      setExportHistory(response.data.export_history || []);
    } catch (error) {
      console.error('Failed to load export history:', error);
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    setExportProgress('Preparing export...');

    try {
      const exportOptions: ExportOptions = {
        format: selectedFormat,
        quality,
        ...(useCustomDimensions && { dimensions: customDimensions }),
        ...(selectedFormat === 'pdf' && { dpi })
      };

      setExportProgress('Processing export...');

      const response = await axios.post(`/api/v1/assets/${assetId}/export`, exportOptions);
      
      if (response.data.success) {
        setExportProgress('Export completed successfully!');
        
        // Refresh export history
        await loadExportHistory();
        
        // Trigger download
        const downloadUrl = response.data.export.url;
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.download = `asset_${assetId}.${selectedFormat}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        if (onExportComplete) {
          onExportComplete(response.data.export);
        }
        
        setTimeout(() => setExportProgress(''), 3000);
      } else {
        setExportProgress('Export failed. Please try again.');
      }
    } catch (error) {
      console.error('Export failed:', error);
      setExportProgress('Export failed. Please check your connection and try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleBatchExport = async () => {
    setIsExporting(true);
    setExportProgress('Preparing batch export...');

    try {
      const formats = availableFormats.filter(f => f !== 'mp4' || assetType === 'reel');
      const exportOptions = {
        formats,
        quality,
        ...(useCustomDimensions && { dimensions: customDimensions }),
        ...(dpi && { dpi })
      };

      setExportProgress('Processing multiple formats...');

      const response = await axios.post(`/api/v1/assets/${assetId}/export/batch`, exportOptions);
      
      if (response.data.success) {
        setExportProgress(`Batch export completed! ${response.data.successful_exports}/${response.data.total_formats} formats exported.`);
        
        // Refresh export history
        await loadExportHistory();
        
        // Download successful exports
        response.data.exports.forEach((exp: any) => {
          if (exp.success && exp.url) {
            const link = document.createElement('a');
            link.href = exp.url;
            link.download = `asset_${assetId}.${exp.format}`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
          }
        });
        
        setTimeout(() => setExportProgress(''), 5000);
      } else {
        setExportProgress('Batch export failed. Please try again.');
      }
    } catch (error) {
      console.error('Batch export failed:', error);
      setExportProgress('Batch export failed. Please check your connection and try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getQualityDescription = (format: string, quality: string): string => {
    if (format === 'pdf') {
      return quality === 'print' ? 'High-resolution (300 DPI)' : 'Standard (150 DPI)';
    }
    if (format === 'mp4') {
      return quality === 'web' ? 'Optimized for social media' : 'High quality';
    }
    return quality === 'print' ? 'High-resolution PNG' : 'Web-optimized PNG';
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <h3 className="text-lg font-semibold mb-4">Export Asset</h3>
      
      {/* Format Selection */}
      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Export Format
        </label>
        <select
          value={selectedFormat}
          onChange={(e) => setSelectedFormat(e.target.value)}
          className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          {availableFormats.map(format => (
            <option key={format} value={format}>
              {format.toUpperCase()} - {getFormatDescription(format)}
            </option>
          ))}
        </select>
      </div>

      {/* Quality Selection */}
      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Quality
        </label>
        <select
          value={quality}
          onChange={(e) => setQuality(e.target.value as 'draft' | 'print' | 'web')}
          className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          <option value="draft">Draft - Fast processing</option>
          <option value="web">Web - Balanced quality</option>
          <option value="print">Print - Highest quality</option>
        </select>
        <p className="text-xs text-gray-500 mt-1">
          {getQualityDescription(selectedFormat, quality)}
        </p>
      </div>

      {/* Custom Dimensions */}
      <div className="mb-4">
        <label className="flex items-center">
          <input
            type="checkbox"
            checked={useCustomDimensions}
            onChange={(e) => setUseCustomDimensions(e.target.checked)}
            className="mr-2"
          />
          <span className="text-sm font-medium text-gray-700">Custom Dimensions</span>
        </label>
        
        {useCustomDimensions && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs text-gray-600">Width (px)</label>
              <input
                type="number"
                value={customDimensions.width}
                onChange={(e) => setCustomDimensions(prev => ({ ...prev, width: parseInt(e.target.value) || 0 }))}
                className="w-full p-2 border border-gray-300 rounded-md text-sm"
                min="1"
                max="4096"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-600">Height (px)</label>
              <input
                type="number"
                value={customDimensions.height}
                onChange={(e) => setCustomDimensions(prev => ({ ...prev, height: parseInt(e.target.value) || 0 }))}
                className="w-full p-2 border border-gray-300 rounded-md text-sm"
                min="1"
                max="4096"
              />
            </div>
          </div>
        )}
      </div>

      {/* DPI Setting for PDF */}
      {selectedFormat === 'pdf' && (
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            DPI (Dots Per Inch)
          </label>
          <select
            value={dpi}
            onChange={(e) => setDpi(parseInt(e.target.value))}
            className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value={72}>72 DPI - Screen quality</option>
            <option value={150}>150 DPI - Standard print</option>
            <option value={300}>300 DPI - High-quality print</option>
          </select>
        </div>
      )}

      {/* Export Progress */}
      {exportProgress && (
        <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
          <p className="text-sm text-blue-800">{exportProgress}</p>
        </div>
      )}

      {/* Export Buttons */}
      <div className="flex gap-2 mb-6">
        <button
          onClick={handleExport}
          disabled={isExporting}
          className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isExporting ? 'Exporting...' : `Export as ${selectedFormat.toUpperCase()}`}
        </button>
        
        <button
          onClick={handleBatchExport}
          disabled={isExporting || availableFormats.length < 2}
          className="flex-1 bg-green-600 text-white py-2 px-4 rounded-md hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isExporting ? 'Exporting...' : 'Export All Formats'}
        </button>
      </div>

      {/* Export History */}
      {exportHistory.length > 0 && (
        <div>
          <h4 className="text-md font-medium mb-3">Export History</h4>
          <div className="max-h-48 overflow-y-auto">
            {exportHistory.map((entry) => (
              <div key={entry.id} className="flex justify-between items-center py-2 px-3 bg-gray-50 rounded-md mb-2">
                <div>
                  <span className="font-medium text-sm">{entry.format.toUpperCase()}</span>
                  <span className="text-xs text-gray-500 ml-2">
                    {formatFileSize(entry.file_size_bytes)}
                  </span>
                </div>
                <div className="text-right">
                  <div className="text-xs text-gray-500">
                    {new Date(entry.exported_at).toLocaleDateString()}
                  </div>
                  <a
                    href={entry.file_url}
                    download
                    className="text-xs text-blue-600 hover:text-blue-800"
                  >
                    Download
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

function getFormatDescription(format: string): string {
  switch (format.toLowerCase()) {
    case 'png':
      return 'High-quality image';
    case 'pdf':
      return 'Print-ready document';
    case 'mp4':
      return 'Video file';
    default:
      return 'Unknown format';
  }
}

export default ExportPanel;