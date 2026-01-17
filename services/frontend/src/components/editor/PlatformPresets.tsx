'use client';

import { useState } from 'react';
import { fabric } from 'fabric';

export interface PlatformPreset {
  id: string;
  name: string;
  category: string;
  width: number;
  height: number;
  description: string;
  icon: string;
  aspectRatio: string;
}

interface PlatformPresetsProps {
  canvas: fabric.Canvas | null;
  onPresetSelect: (preset: PlatformPreset) => void;
  currentSize: { width: number; height: number };
  className?: string;
}

export const platformPresets: PlatformPreset[] = [
  // Social Media - Instagram
  {
    id: 'instagram-post',
    name: 'Instagram Post',
    category: 'Instagram',
    width: 1080,
    height: 1080,
    description: 'Square format for Instagram feed posts',
    icon: '📷',
    aspectRatio: '1:1'
  },
  {
    id: 'instagram-story',
    name: 'Instagram Story',
    category: 'Instagram',
    width: 1080,
    height: 1920,
    description: 'Vertical format for Instagram stories',
    icon: '📱',
    aspectRatio: '9:16'
  },
  {
    id: 'instagram-reel',
    name: 'Instagram Reel',
    category: 'Instagram',
    width: 1080,
    height: 1920,
    description: 'Vertical video format for Instagram reels',
    icon: '🎥',
    aspectRatio: '9:16'
  },

  // Social Media - Facebook
  {
    id: 'facebook-post',
    name: 'Facebook Post',
    category: 'Facebook',
    width: 1200,
    height: 630,
    description: 'Landscape format for Facebook feed posts',
    icon: '👥',
    aspectRatio: '1.91:1'
  },
  {
    id: 'facebook-cover',
    name: 'Facebook Cover',
    category: 'Facebook',
    width: 1640,
    height: 859,
    description: 'Cover photo for Facebook pages',
    icon: '🖼️',
    aspectRatio: '1.91:1'
  },
  {
    id: 'facebook-story',
    name: 'Facebook Story',
    category: 'Facebook',
    width: 1080,
    height: 1920,
    description: 'Vertical format for Facebook stories',
    icon: '📖',
    aspectRatio: '9:16'
  },

  // Social Media - Twitter/X
  {
    id: 'twitter-post',
    name: 'Twitter Post',
    category: 'Twitter',
    width: 1024,
    height: 512,
    description: 'Landscape format for Twitter posts',
    icon: '🐦',
    aspectRatio: '2:1'
  },
  {
    id: 'twitter-header',
    name: 'Twitter Header',
    category: 'Twitter',
    width: 1500,
    height: 500,
    description: 'Header image for Twitter profiles',
    icon: '🎯',
    aspectRatio: '3:1'
  },

  // Social Media - LinkedIn
  {
    id: 'linkedin-post',
    name: 'LinkedIn Post',
    category: 'LinkedIn',
    width: 1200,
    height: 627,
    description: 'Landscape format for LinkedIn posts',
    icon: '💼',
    aspectRatio: '1.91:1'
  },
  {
    id: 'linkedin-cover',
    name: 'LinkedIn Cover',
    category: 'LinkedIn',
    width: 1584,
    height: 396,
    description: 'Cover image for LinkedIn profiles',
    icon: '🏢',
    aspectRatio: '4:1'
  },

  // Print Materials
  {
    id: 'poster-a4',
    name: 'A4 Poster',
    category: 'Print',
    width: 595,
    height: 842,
    description: 'Standard A4 size poster (210×297mm)',
    icon: '📄',
    aspectRatio: '√2:1'
  },
  {
    id: 'poster-a3',
    name: 'A3 Poster',
    category: 'Print',
    width: 842,
    height: 1191,
    description: 'Large A3 size poster (297×420mm)',
    icon: '📋',
    aspectRatio: '√2:1'
  },
  {
    id: 'flyer-letter',
    name: 'Letter Flyer',
    category: 'Print',
    width: 612,
    height: 792,
    description: 'US Letter size flyer (8.5×11 inches)',
    icon: '📃',
    aspectRatio: '1.29:1'
  },
  {
    id: 'business-card',
    name: 'Business Card',
    category: 'Print',
    width: 252,
    height: 144,
    description: 'Standard business card (3.5×2 inches)',
    icon: '💳',
    aspectRatio: '1.75:1'
  },

  // Web & Digital
  {
    id: 'web-banner',
    name: 'Web Banner',
    category: 'Web',
    width: 1200,
    height: 300,
    description: 'Horizontal web banner',
    icon: '🌐',
    aspectRatio: '4:1'
  },
  {
    id: 'email-header',
    name: 'Email Header',
    category: 'Web',
    width: 600,
    height: 200,
    description: 'Email newsletter header',
    icon: '✉️',
    aspectRatio: '3:1'
  },

  // Custom
  {
    id: 'custom',
    name: 'Custom Size',
    category: 'Custom',
    width: 800,
    height: 600,
    description: 'Define your own dimensions',
    icon: '⚙️',
    aspectRatio: 'Custom'
  }
];

export default function PlatformPresets({ 
  canvas, 
  onPresetSelect, 
  currentSize, 
  className = '' 
}: PlatformPresetsProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [showPreview, setShowPreview] = useState(false);
  const [previewPreset, setPreviewPreset] = useState<PlatformPreset | null>(null);

  const categories = ['All', ...Array.from(new Set(platformPresets.map(p => p.category)))];

  const filteredPresets = selectedCategory === 'All' 
    ? platformPresets 
    : platformPresets.filter(p => p.category === selectedCategory);

  const handlePresetClick = (preset: PlatformPreset) => {
    if (preset.id === 'custom') {
      // Handle custom size input
      const width = prompt('Enter width (px):', currentSize.width.toString());
      const height = prompt('Enter height (px):', currentSize.height.toString());
      
      if (width && height) {
        const customPreset: PlatformPreset = {
          ...preset,
          width: parseInt(width),
          height: parseInt(height),
          name: `Custom ${width}×${height}`,
          aspectRatio: `${width}:${height}`
        };
        onPresetSelect(customPreset);
      }
    } else {
      onPresetSelect(preset);
    }
  };

  const handlePreview = (preset: PlatformPreset) => {
    setPreviewPreset(preset);
    setShowPreview(true);
  };

  const isCurrentSize = (preset: PlatformPreset) => {
    return currentSize.width === preset.width && currentSize.height === preset.height;
  };

  const getScalePreview = (preset: PlatformPreset) => {
    const maxSize = 60;
    const scale = Math.min(maxSize / preset.width, maxSize / preset.height);
    return {
      width: preset.width * scale,
      height: preset.height * scale
    };
  };

  return (
    <div className={`bg-white border border-gray-200 rounded-lg shadow-sm ${className}`}>
      <div className="p-4 border-b border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Platform Presets</h3>
        <p className="text-sm text-gray-600">Choose from optimized sizes for different platforms</p>
      </div>

      {/* Category Filter */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex flex-wrap gap-2">
          {categories.map((category) => (
            <button
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`px-3 py-1 text-sm rounded-full transition-colors ${
                selectedCategory === category
                  ? 'bg-blue-100 text-blue-700 border border-blue-200'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      {/* Presets Grid */}
      <div className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-96 overflow-y-auto custom-scrollbar">
          {filteredPresets.map((preset) => {
            const preview = getScalePreview(preset);
            const isCurrent = isCurrentSize(preset);
            
            return (
              <div
                key={preset.id}
                className={`p-3 border rounded-lg cursor-pointer transition-all hover:shadow-md ${
                  isCurrent 
                    ? 'border-blue-500 bg-blue-50' 
                    : 'border-gray-200 hover:border-gray-300'
                }`}
                onClick={() => handlePresetClick(preset)}
              >
                <div className="flex items-start space-x-3">
                  {/* Preview Box */}
                  <div className="flex-shrink-0 flex items-center justify-center w-16 h-16 bg-gray-100 rounded border">
                    <div
                      className="bg-blue-500 rounded-sm"
                      style={{
                        width: `${preview.width}px`,
                        height: `${preview.height}px`,
                        minWidth: '8px',
                        minHeight: '8px'
                      }}
                    />
                  </div>

                  {/* Preset Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2">
                      <span className="text-lg">{preset.icon}</span>
                      <h4 className="text-sm font-medium text-gray-900 truncate">
                        {preset.name}
                      </h4>
                      {isCurrent && (
                        <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                          Current
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-1">{preset.description}</p>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs font-mono text-gray-600">
                        {preset.width}×{preset.height}
                      </span>
                      <span className="text-xs text-gray-500">
                        {preset.aspectRatio}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Current Size Display */}
      <div className="p-4 border-t border-gray-200 bg-gray-50">
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-600">Current Canvas Size:</span>
          <span className="font-mono text-gray-900">
            {currentSize.width} × {currentSize.height}
          </span>
        </div>
      </div>

      {/* Preview Modal */}
      {showPreview && previewPreset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold mb-4">{previewPreset.name}</h3>
            <div className="text-center mb-4">
              <div className="inline-block border-2 border-gray-300 p-4">
                <div
                  className="bg-blue-500"
                  style={{
                    width: `${Math.min(200, previewPreset.width / 4)}px`,
                    height: `${Math.min(200, previewPreset.height / 4)}px`
                  }}
                />
              </div>
            </div>
            <div className="text-sm text-gray-600 space-y-1">
              <p><strong>Dimensions:</strong> {previewPreset.width} × {previewPreset.height}</p>
              <p><strong>Aspect Ratio:</strong> {previewPreset.aspectRatio}</p>
              <p><strong>Category:</strong> {previewPreset.category}</p>
            </div>
            <div className="flex space-x-3 mt-6">
              <button
                onClick={() => {
                  handlePresetClick(previewPreset);
                  setShowPreview(false);
                }}
                className="flex-1 bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700 transition-colors"
              >
                Use This Size
              </button>
              <button
                onClick={() => setShowPreview(false)}
                className="flex-1 bg-gray-200 text-gray-800 py-2 px-4 rounded hover:bg-gray-300 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}