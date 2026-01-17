'use client';

import { useState, useCallback, useEffect } from 'react';
import { fabric } from 'fabric';
import AppLayout from '@/components/layout/AppLayout';
import MobileCanvasEditor from '@/components/editor/MobileCanvasEditor';
import MobileToolbar from '@/components/editor/MobileToolbar';
import PlatformPresets, { PlatformPreset } from '@/components/editor/PlatformPresets';

export default function MobileEditorPage() {
  const [canvas, setCanvas] = useState<fabric.Canvas | null>(null);
  const [selectedTool, setSelectedTool] = useState<string>('select');
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 600 });
  const [showPresets, setShowPresets] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  const user = {
    name: 'Alex Johnson',
    role: 'Student Designer',
  };

  // Detect mobile device
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const handleCanvasChange = useCallback((fabricCanvas: fabric.Canvas) => {
    setCanvas(fabricCanvas);
  }, []);

  const handleToolSelect = useCallback((tool: string) => {
    setSelectedTool(tool);
  }, []);

  const handlePresetSelect = useCallback((preset: PlatformPreset) => {
    const newSize = { width: preset.width, height: preset.height };
    setCanvasSize(newSize);
    setShowPresets(false);
  }, []);

  const handleExport = () => {
    if (!canvas) return;

    const methods = (canvas as any).editorMethods;
    if (methods) {
      const dataURL = methods.exportAsImage('png');
      if (dataURL) {
        // On mobile, try to use the Web Share API if available
        if (navigator.share && navigator.canShare) {
          // Convert data URL to blob
          fetch(dataURL)
            .then(res => res.blob())
            .then(blob => {
              const file = new File([blob], `canvas-export-${Date.now()}.png`, { type: 'image/png' });
              
              if (navigator.canShare({ files: [file] })) {
                navigator.share({
                  title: 'Canvas Export',
                  text: 'Check out my design!',
                  files: [file]
                });
              } else {
                // Fallback to download
                downloadImage(dataURL);
              }
            })
            .catch(() => downloadImage(dataURL));
        } else {
          downloadImage(dataURL);
        }
      }
    }
  };

  const downloadImage = (dataURL: string) => {
    const link = document.createElement('a');
    link.download = `canvas-export-${canvasSize.width}x${canvasSize.height}.png`;
    link.href = dataURL;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <AppLayout user={user} showSidebar={false}>
      <div className="space-y-4">
        {/* Mobile Header */}
        <div className="flex items-center justify-between border-b border-gray-200 pb-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Editor</h1>
            <p className="text-sm text-gray-600">
              {canvasSize.width} × {canvasSize.height}
            </p>
          </div>
          
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setShowPresets(!showPresets)}
              className={`px-3 py-2 text-sm rounded-lg transition-colors ${
                showPresets 
                  ? 'bg-blue-100 text-blue-700' 
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              📱
            </button>
            
            <button
              onClick={handleExport}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
            >
              📤
            </button>
          </div>
        </div>

        {/* Platform Presets Modal */}
        {showPresets && (
          <div className="fixed inset-0 z-50 bg-black bg-opacity-50 flex items-end">
            <div className="bg-white rounded-t-lg w-full max-h-[80vh] overflow-hidden animate-slide-up">
              <div className="p-4 border-b border-gray-200 flex items-center justify-between">
                <h2 className="text-lg font-semibold">Choose Size</h2>
                <button
                  onClick={() => setShowPresets(false)}
                  className="w-8 h-8 rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 flex items-center justify-center"
                >
                  ✕
                </button>
              </div>
              <div className="overflow-y-auto">
                <PlatformPresets
                  canvas={canvas}
                  onPresetSelect={handlePresetSelect}
                  currentSize={canvasSize}
                  className="border-0 shadow-none"
                />
              </div>
            </div>
          </div>
        )}

        {/* Canvas Area */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <MobileCanvasEditor
            width={canvasSize.width}
            height={canvasSize.height}
            onCanvasChange={handleCanvasChange}
            className="w-full"
          />
        </div>

        {/* Mobile Tips */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h3 className="text-sm font-medium text-blue-900 mb-2">Touch Gestures</h3>
          <ul className="text-sm text-blue-800 space-y-1">
            <li>• Tap to select objects</li>
            <li>• Double-tap text to edit</li>
            <li>• Two fingers to pan around canvas</li>
            <li>• Pinch to zoom in/out</li>
            <li>• Long press for context menu</li>
          </ul>
        </div>

        {/* Accessibility Features */}
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <h3 className="text-sm font-medium text-green-900 mb-2">Accessibility</h3>
          <ul className="text-sm text-green-800 space-y-1">
            <li>• Large touch targets for easy interaction</li>
            <li>• High contrast selection indicators</li>
            <li>• Haptic feedback for actions</li>
            <li>• Voice-over compatible interface</li>
          </ul>
        </div>

        {/* Performance Info */}
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <h3 className="text-sm font-medium text-yellow-900 mb-2">Performance Tips</h3>
          <ul className="text-sm text-yellow-800 space-y-1">
            <li>• Canvas auto-scales for your device</li>
            <li>• Optimized for mobile networks</li>
            <li>• Reduced memory usage on mobile</li>
            <li>• Efficient touch event handling</li>
          </ul>
        </div>
      </div>

      {/* Mobile Toolbar */}
      <MobileToolbar
        canvas={canvas}
        onToolSelect={handleToolSelect}
      />
    </AppLayout>
  );
}