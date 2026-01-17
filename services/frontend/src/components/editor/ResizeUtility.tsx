'use client';

import { useState } from 'react';
import { fabric } from 'fabric';
import { PlatformPreset } from './PlatformPresets';

interface ResizeUtilityProps {
  canvas: fabric.Canvas | null;
  currentSize: { width: number; height: number };
  onResize: (newSize: { width: number; height: number }) => void;
  className?: string;
}

export type ResizeMode = 'fit' | 'fill' | 'stretch' | 'center';

export interface ResizeOptions {
  mode: ResizeMode;
  maintainAspectRatio: boolean;
  scaleContent: boolean;
  repositionContent: boolean;
}

export default function ResizeUtility({ 
  canvas, 
  currentSize, 
  onResize, 
  className = '' 
}: ResizeUtilityProps) {
  const [resizeOptions, setResizeOptions] = useState<ResizeOptions>({
    mode: 'fit',
    maintainAspectRatio: true,
    scaleContent: true,
    repositionContent: true
  });

  const [targetSize, setTargetSize] = useState(currentSize);
  const [showPreview, setShowPreview] = useState(false);

  const resizeModes = [
    {
      id: 'fit' as ResizeMode,
      name: 'Fit Content',
      description: 'Scale content to fit within new dimensions',
      icon: '📐'
    },
    {
      id: 'fill' as ResizeMode,
      name: 'Fill Canvas',
      description: 'Scale content to fill new canvas, may crop',
      icon: '🔳'
    },
    {
      id: 'stretch' as ResizeMode,
      name: 'Stretch',
      description: 'Stretch content to match new dimensions',
      icon: '↔️'
    },
    {
      id: 'center' as ResizeMode,
      name: 'Center Only',
      description: 'Keep content size, center in new canvas',
      icon: '🎯'
    }
  ];

  const calculateResizeTransform = (
    oldSize: { width: number; height: number },
    newSize: { width: number; height: number },
    mode: ResizeMode
  ) => {
    const scaleX = newSize.width / oldSize.width;
    const scaleY = newSize.height / oldSize.height;

    switch (mode) {
      case 'fit':
        const fitScale = Math.min(scaleX, scaleY);
        return {
          scaleX: fitScale,
          scaleY: fitScale,
          offsetX: (newSize.width - oldSize.width * fitScale) / 2,
          offsetY: (newSize.height - oldSize.height * fitScale) / 2
        };
      
      case 'fill':
        const fillScale = Math.max(scaleX, scaleY);
        return {
          scaleX: fillScale,
          scaleY: fillScale,
          offsetX: (newSize.width - oldSize.width * fillScale) / 2,
          offsetY: (newSize.height - oldSize.height * fillScale) / 2
        };
      
      case 'stretch':
        return {
          scaleX,
          scaleY,
          offsetX: 0,
          offsetY: 0
        };
      
      case 'center':
        return {
          scaleX: 1,
          scaleY: 1,
          offsetX: (newSize.width - oldSize.width) / 2,
          offsetY: (newSize.height - oldSize.height) / 2
        };
      
      default:
        return { scaleX: 1, scaleY: 1, offsetX: 0, offsetY: 0 };
    }
  };

  const applyResize = (newSize: { width: number; height: number }, options: ResizeOptions) => {
    if (!canvas) return;

    const transform = calculateResizeTransform(currentSize, newSize, options.mode);

    if (options.scaleContent) {
      // Get all objects on canvas
      const objects = canvas.getObjects();
      
      objects.forEach(obj => {
        const currentLeft = obj.left || 0;
        const currentTop = obj.top || 0;
        const currentScaleX = obj.scaleX || 1;
        const currentScaleY = obj.scaleY || 1;

        // Apply scaling
        if (options.maintainAspectRatio && options.mode !== 'stretch') {
          obj.set({
            scaleX: currentScaleX * transform.scaleX,
            scaleY: currentScaleY * transform.scaleX, // Use same scale for both axes
          });
        } else {
          obj.set({
            scaleX: currentScaleX * transform.scaleX,
            scaleY: currentScaleY * transform.scaleY,
          });
        }

        // Apply repositioning
        if (options.repositionContent) {
          obj.set({
            left: currentLeft * transform.scaleX + transform.offsetX,
            top: currentTop * transform.scaleY + transform.offsetY,
          });
        }

        obj.setCoords();
      });
    }

    // Update canvas size
    canvas.setDimensions(newSize);
    canvas.renderAll();

    // Call the resize callback
    onResize(newSize);
  };

  const handlePreviewResize = () => {
    setShowPreview(true);
  };

  const handleApplyResize = () => {
    applyResize(targetSize, resizeOptions);
    setShowPreview(false);
  };

  const getPreviewTransform = () => {
    return calculateResizeTransform(currentSize, targetSize, resizeOptions.mode);
  };

  return (
    <div className={`bg-white border border-gray-200 rounded-lg shadow-sm ${className}`}>
      <div className="p-4 border-b border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Resize Canvas</h3>
        <p className="text-sm text-gray-600">Resize your canvas and adjust content positioning</p>
      </div>

      <div className="p-4 space-y-4">
        {/* Target Size Input */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Target Size</label>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Width (px)</label>
              <input
                type="number"
                value={targetSize.width}
                onChange={(e) => setTargetSize(prev => ({ ...prev, width: Number(e.target.value) }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Height (px)</label>
              <input
                type="number"
                value={targetSize.height}
                onChange={(e) => setTargetSize(prev => ({ ...prev, height: Number(e.target.value) }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Resize Mode */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Resize Mode</label>
          <div className="space-y-2">
            {resizeModes.map((mode) => (
              <label key={mode.id} className="flex items-center p-2 border border-gray-200 rounded-md cursor-pointer hover:bg-gray-50">
                <input
                  type="radio"
                  name="resizeMode"
                  value={mode.id}
                  checked={resizeOptions.mode === mode.id}
                  onChange={(e) => setResizeOptions(prev => ({ ...prev, mode: e.target.value as ResizeMode }))}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                />
                <div className="ml-3 flex-1">
                  <div className="flex items-center space-x-2">
                    <span className="text-lg">{mode.icon}</span>
                    <span className="text-sm font-medium text-gray-900">{mode.name}</span>
                  </div>
                  <p className="text-xs text-gray-500">{mode.description}</p>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Options */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Options</label>
          <div className="space-y-2">
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={resizeOptions.maintainAspectRatio}
                onChange={(e) => setResizeOptions(prev => ({ ...prev, maintainAspectRatio: e.target.checked }))}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <span className="ml-2 text-sm text-gray-700">Maintain aspect ratio</span>
            </label>
            
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={resizeOptions.scaleContent}
                onChange={(e) => setResizeOptions(prev => ({ ...prev, scaleContent: e.target.checked }))}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <span className="ml-2 text-sm text-gray-700">Scale existing content</span>
            </label>
            
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={resizeOptions.repositionContent}
                onChange={(e) => setResizeOptions(prev => ({ ...prev, repositionContent: e.target.checked }))}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <span className="ml-2 text-sm text-gray-700">Reposition content</span>
            </label>
          </div>
        </div>

        {/* Current vs Target Size */}
        <div className="bg-gray-50 p-3 rounded-md">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-600">Current:</span>
              <p className="font-mono text-gray-900">{currentSize.width} × {currentSize.height}</p>
            </div>
            <div>
              <span className="text-gray-600">Target:</span>
              <p className="font-mono text-gray-900">{targetSize.width} × {targetSize.height}</p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex space-x-3">
          <button
            onClick={handlePreviewResize}
            className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 transition-colors"
          >
            Preview
          </button>
          <button
            onClick={() => applyResize(targetSize, resizeOptions)}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
          >
            Apply Resize
          </button>
        </div>
      </div>

      {/* Preview Modal */}
      {showPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-lg p-6 max-w-lg w-full mx-4">
            <h3 className="text-lg font-semibold mb-4">Resize Preview</h3>
            
            <div className="mb-4">
              <div className="text-sm text-gray-600 mb-2">Transformation Preview:</div>
              <div className="bg-gray-100 p-3 rounded text-sm font-mono">
                {(() => {
                  const transform = getPreviewTransform();
                  return (
                    <div className="space-y-1">
                      <div>Scale X: {transform.scaleX.toFixed(2)}</div>
                      <div>Scale Y: {transform.scaleY.toFixed(2)}</div>
                      <div>Offset X: {transform.offsetX.toFixed(0)}px</div>
                      <div>Offset Y: {transform.offsetY.toFixed(0)}px</div>
                    </div>
                  );
                })()}
              </div>
            </div>

            <div className="mb-4">
              <div className="text-sm text-gray-600 mb-2">Size Comparison:</div>
              <div className="flex items-center justify-center space-x-4 p-4 bg-gray-50 rounded">
                <div className="text-center">
                  <div className="text-xs text-gray-500 mb-1">Current</div>
                  <div 
                    className="bg-blue-500 mx-auto"
                    style={{
                      width: `${Math.min(80, currentSize.width / 10)}px`,
                      height: `${Math.min(60, currentSize.height / 10)}px`
                    }}
                  />
                  <div className="text-xs mt-1">{currentSize.width}×{currentSize.height}</div>
                </div>
                <div className="text-gray-400">→</div>
                <div className="text-center">
                  <div className="text-xs text-gray-500 mb-1">Target</div>
                  <div 
                    className="bg-green-500 mx-auto"
                    style={{
                      width: `${Math.min(80, targetSize.width / 10)}px`,
                      height: `${Math.min(60, targetSize.height / 10)}px`
                    }}
                  />
                  <div className="text-xs mt-1">{targetSize.width}×{targetSize.height}</div>
                </div>
              </div>
            </div>

            <div className="flex space-x-3">
              <button
                onClick={handleApplyResize}
                className="flex-1 bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700 transition-colors"
              >
                Apply Resize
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