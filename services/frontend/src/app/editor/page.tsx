'use client';

import { useState, useCallback, useEffect } from 'react';
import { fabric } from 'fabric';
import { useRouter } from 'next/navigation';
import AppLayout from '@/components/layout/AppLayout';
import CanvasEditor from '@/components/editor/CanvasEditor';
import EditorToolbar from '@/components/editor/EditorToolbar';
import PropertiesPanel from '@/components/editor/PropertiesPanel';
import PlatformPresets, { PlatformPreset } from '@/components/editor/PlatformPresets';
import ResizeUtility from '@/components/editor/ResizeUtility';

export default function EditorPage() {
  const router = useRouter();
  const [canvas, setCanvas] = useState<fabric.Canvas | null>(null);
  const [selectedTool, setSelectedTool] = useState<string>('select');
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 600 });
  const [showProperties, setShowProperties] = useState(true);
  const [showPresets, setShowPresets] = useState(false);
  const [showResize, setShowResize] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  const user = {
    name: 'Alex Johnson',
    role: 'Student Designer',
  };

  // Detect mobile and redirect if needed
  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      
      // Redirect to mobile version if on mobile device
      if (mobile && window.location.pathname === '/editor') {
        router.push('/editor/mobile');
      }
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    
    return () => window.removeEventListener('resize', checkMobile);
  }, [router]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only handle shortcuts when not in input fields
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      const isCtrlOrCmd = e.ctrlKey || e.metaKey;
      
      if (isCtrlOrCmd) {
        switch (e.key.toLowerCase()) {
          case 'z':
            e.preventDefault();
            if (canvas) {
              const methods = (canvas as any).editorMethods;
              if (methods) {
                if (e.shiftKey) {
                  methods.redo();
                } else {
                  methods.undo();
                }
              }
            }
            break;
          case 'y':
            e.preventDefault();
            if (canvas) {
              const methods = (canvas as any).editorMethods;
              if (methods) methods.redo();
            }
            break;
          case 's':
            e.preventDefault();
            handleExport();
            break;
          case 'a':
            e.preventDefault();
            if (canvas) {
              canvas.getObjects().forEach(obj => {
                canvas.setActiveObject(obj);
              });
              canvas.renderAll();
            }
            break;
        }
      }

      // Delete key
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (canvas) {
          const methods = (canvas as any).editorMethods;
          if (methods) methods.deleteSelected();
        }
      }

      // Tool shortcuts
      switch (e.key.toLowerCase()) {
        case 't':
          if (!isCtrlOrCmd) {
            handleToolSelect('text');
          }
          break;
        case 'r':
          if (!isCtrlOrCmd) {
            handleToolSelect('rectangle');
          }
          break;
        case 'c':
          if (!isCtrlOrCmd) {
            handleToolSelect('circle');
          }
          break;
        case 'v':
          if (!isCtrlOrCmd) {
            handleToolSelect('select');
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canvas]);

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

  const handleCanvasResize = useCallback((newSize: { width: number; height: number }) => {
    setCanvasSize(newSize);
  }, []);

  const handleExport = () => {
    if (!canvas) return;

    const methods = (canvas as any).editorMethods;
    if (methods) {
      const dataURL = methods.exportAsImage('png');
      if (dataURL) {
        // Create download link
        const link = document.createElement('a');
        link.download = `canvas-export-${canvasSize.width}x${canvasSize.height}.png`;
        link.href = dataURL;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    }
  };

  const handleExportMultiple = () => {
    if (!canvas) return;

    const methods = (canvas as any).editorMethods;
    if (!methods) return;

    // Common social media formats for batch export
    const exportFormats = [
      { name: 'Instagram Post', width: 1080, height: 1080 },
      { name: 'Instagram Story', width: 1080, height: 1920 },
      { name: 'Facebook Post', width: 1200, height: 630 },
      { name: 'Twitter Post', width: 1024, height: 512 },
    ];

    // Save current canvas state
    const currentState = canvas.toJSON();
    const currentSize = { width: canvas.width || 800, height: canvas.height || 600 };

    exportFormats.forEach((format, index) => {
      setTimeout(() => {
        // Temporarily resize canvas
        canvas.setDimensions({ width: format.width, height: format.height });
        
        // Scale content to fit
        const scaleX = format.width / currentSize.width;
        const scaleY = format.height / currentSize.height;
        const scale = Math.min(scaleX, scaleY);
        
        const objects = canvas.getObjects();
        objects.forEach(obj => {
          const currentLeft = obj.left || 0;
          const currentTop = obj.top || 0;
          const currentScaleX = obj.scaleX || 1;
          const currentScaleY = obj.scaleY || 1;
          
          obj.set({
            left: currentLeft * scale + (format.width - currentSize.width * scale) / 2,
            top: currentTop * scale + (format.height - currentSize.height * scale) / 2,
            scaleX: currentScaleX * scale,
            scaleY: currentScaleY * scale,
          });
          obj.setCoords();
        });
        
        canvas.renderAll();
        
        // Export
        const dataURL = methods.exportAsImage('png');
        if (dataURL) {
          const link = document.createElement('a');
          link.download = `${format.name.toLowerCase().replace(/\s+/g, '-')}-${format.width}x${format.height}.png`;
          link.href = dataURL;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        }
        
        // Restore original state after last export
        if (index === exportFormats.length - 1) {
          setTimeout(() => {
            canvas.loadFromJSON(currentState, () => {
              canvas.setDimensions(currentSize);
              canvas.renderAll();
            });
          }, 100);
        }
      }, index * 200); // Stagger exports
    });
  };

  // Don't render on mobile (will redirect)
  if (isMobile) {
    return (
      <AppLayout user={user}>
        <div className="flex items-center justify-center min-h-[50vh]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Redirecting to mobile editor...</p>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout user={user}>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-gray-200 pb-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Content Editor</h1>
            <p className="text-gray-600 mt-1">
              Create and edit your content with our visual canvas editor
            </p>
          </div>
          
          <div className="flex items-center space-x-3 mt-4 sm:mt-0">
            {/* Platform Presets Button */}
            <button
              onClick={() => setShowPresets(!showPresets)}
              className={`px-3 py-2 border rounded-md text-sm font-medium transition-colors focus-ring ${
                showPresets 
                  ? 'bg-green-50 text-green-700 border-green-200' 
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
              aria-label="Toggle platform presets"
            >
              📱 Presets
            </button>

            {/* Resize Button */}
            <button
              onClick={() => setShowResize(!showResize)}
              className={`px-3 py-2 border rounded-md text-sm font-medium transition-colors focus-ring ${
                showResize 
                  ? 'bg-purple-50 text-purple-700 border-purple-200' 
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
              aria-label="Toggle resize utility"
            >
              📐 Resize
            </button>

            {/* Properties Button */}
            <button
              onClick={() => setShowProperties(!showProperties)}
              className={`px-3 py-2 border rounded-md text-sm font-medium transition-colors focus-ring ${
                showProperties 
                  ? 'bg-blue-50 text-blue-700 border-blue-200' 
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
              aria-label="Toggle properties panel"
            >
              ⚙️ Properties
            </button>

            {/* Export Dropdown */}
            <div className="relative group">
              <button 
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors text-sm font-medium focus-ring"
                aria-label="Export options"
              >
                📥 Export
              </button>
              <div className="absolute right-0 mt-1 w-48 bg-white border border-gray-200 rounded-md shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-10">
                <button
                  onClick={handleExport}
                  className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 focus-ring"
                >
                  Export Current Size
                </button>
                <button
                  onClick={handleExportMultiple}
                  className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 focus-ring"
                >
                  Export All Formats
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Keyboard Shortcuts Help */}
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <h3 className="text-sm font-medium text-gray-900 mb-2">Keyboard Shortcuts</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm text-gray-600">
            <div><kbd className="bg-white px-1 rounded">Ctrl+Z</kbd> Undo</div>
            <div><kbd className="bg-white px-1 rounded">Ctrl+Y</kbd> Redo</div>
            <div><kbd className="bg-white px-1 rounded">Ctrl+S</kbd> Export</div>
            <div><kbd className="bg-white px-1 rounded">Del</kbd> Delete</div>
            <div><kbd className="bg-white px-1 rounded">T</kbd> Text Tool</div>
            <div><kbd className="bg-white px-1 rounded">R</kbd> Rectangle</div>
            <div><kbd className="bg-white px-1 rounded">C</kbd> Circle</div>
            <div><kbd className="bg-white px-1 rounded">V</kbd> Select</div>
          </div>
        </div>

        {/* Side Panels */}
        <div className="grid grid-cols-12 gap-6">
          {/* Left Sidebar */}
          <div className="col-span-12 lg:col-span-3 space-y-4">
            {/* Toolbar */}
            <EditorToolbar
              canvas={canvas}
              onToolSelect={handleToolSelect}
            />

            {/* Platform Presets */}
            {showPresets && (
              <PlatformPresets
                canvas={canvas}
                onPresetSelect={handlePresetSelect}
                currentSize={canvasSize}
              />
            )}

            {/* Resize Utility */}
            {showResize && (
              <ResizeUtility
                canvas={canvas}
                currentSize={canvasSize}
                onResize={handleCanvasResize}
              />
            )}
          </div>

          {/* Canvas Area */}
          <div className={`col-span-12 ${showProperties ? 'lg:col-span-6' : 'lg:col-span-9'}`}>
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="flex justify-center">
                <div className="relative">
                  <CanvasEditor
                    width={canvasSize.width}
                    height={canvasSize.height}
                    onCanvasChange={handleCanvasChange}
                    className="max-w-full"
                  />
                  
                  {/* Canvas Info */}
                  <div className="absolute top-2 right-2 bg-black bg-opacity-75 text-white text-xs px-2 py-1 rounded">
                    {canvasSize.width} × {canvasSize.height}
                  </div>
                </div>
              </div>

              {/* Canvas Controls */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center space-x-2 text-sm text-gray-600">
                  <span>Selected Tool:</span>
                  <span className="font-medium capitalize">{selectedTool}</span>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => {
                      if (canvas) {
                        const methods = (canvas as any).editorMethods;
                        if (methods) methods.changeBackgroundColor('#ffffff');
                      }
                    }}
                    className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-50 transition-colors focus-ring"
                  >
                    Reset Background
                  </button>
                  
                  <button
                    onClick={() => {
                      if (canvas) {
                        canvas.clear();
                        canvas.setBackgroundColor('#ffffff', () => {
                          canvas.renderAll();
                        });
                      }
                    }}
                    className="px-3 py-1 text-sm text-red-600 border border-red-300 rounded hover:bg-red-50 transition-colors focus-ring"
                  >
                    Clear Canvas
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Tips */}
            <div className="mt-4 bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="text-sm font-medium text-blue-900 mb-2">Multi-Platform Tips</h3>
              <ul className="text-sm text-blue-800 space-y-1">
                <li>• Use platform presets for optimized social media dimensions</li>
                <li>• Export all formats at once for multi-platform campaigns</li>
                <li>• Resize utility maintains content proportions automatically</li>
                <li>• Preview changes before applying to avoid unwanted modifications</li>
              </ul>
            </div>
          </div>

          {/* Properties Panel */}
          {showProperties && (
            <div className="col-span-12 lg:col-span-3">
              <PropertiesPanel canvas={canvas} />
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}