'use client';

import { useState, useEffect } from 'react';
import { fabric } from 'fabric';

interface MobileToolbarProps {
  canvas: fabric.Canvas | null;
  onToolSelect?: (tool: string) => void;
  className?: string;
}

export default function MobileToolbar({ canvas, onToolSelect, className = '' }: MobileToolbarProps) {
  const [activeTool, setActiveTool] = useState<string>('select');
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showTextOptions, setShowTextOptions] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  // Detect if we're on mobile
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const tools = [
    { id: 'select', name: 'Select', icon: '👆', primary: true },
    { id: 'text', name: 'Text', icon: '📝', primary: true },
    { id: 'rectangle', name: 'Rectangle', icon: '⬜', primary: true },
    { id: 'circle', name: 'Circle', icon: '⭕', primary: true },
    { id: 'color', name: 'Colors', icon: '🎨', primary: false },
    { id: 'undo', name: 'Undo', icon: '↶', primary: false },
    { id: 'redo', name: 'Redo', icon: '↷', primary: false },
    { id: 'delete', name: 'Delete', icon: '🗑️', primary: false },
  ];

  const primaryTools = tools.filter(tool => tool.primary);
  const secondaryTools = tools.filter(tool => !tool.primary);

  const colors = [
    '#3b82f6', '#ef4444', '#10b981', '#f59e0b', 
    '#8b5cf6', '#ec4899', '#6b7280', '#000000'
  ];

  const handleToolClick = (tool: string) => {
    setActiveTool(tool);
    onToolSelect?.(tool);

    if (!canvas) return;

    const methods = (canvas as any).editorMethods;
    if (!methods) return;

    switch (tool) {
      case 'text':
        methods.addText('Tap to edit');
        break;
      case 'rectangle':
        methods.addRectangle();
        break;
      case 'circle':
        methods.addCircle();
        break;
      case 'delete':
        methods.deleteSelected();
        break;
      case 'undo':
        methods.undo();
        break;
      case 'redo':
        methods.redo();
        break;
      case 'color':
        setShowColorPicker(!showColorPicker);
        break;
    }

    // Close expanded menu after tool selection on mobile
    if (isMobile && tool !== 'color') {
      setIsExpanded(false);
    }
  };

  const handleColorChange = (color: string) => {
    if (!canvas) return;

    const activeObject = canvas.getActiveObject();
    if (activeObject) {
      if (activeObject.type === 'text') {
        activeObject.set('fill', color);
      } else {
        activeObject.set('fill', color);
      }
      canvas.renderAll();
    } else {
      const methods = (canvas as any).editorMethods;
      if (methods) {
        methods.changeBackgroundColor(color);
      }
    }
    setShowColorPicker(false);
  };

  const canUndo = canvas && (canvas as any).editorMethods?.canUndo;
  const canRedo = canvas && (canvas as any).editorMethods?.canRedo;

  if (!isMobile) {
    // Return regular toolbar for desktop
    return (
      <div className={`bg-white border border-gray-200 rounded-lg shadow-sm p-4 ${className}`}>
        <div className="flex flex-wrap gap-2">
          {tools.map((tool) => (
            <button
              key={tool.id}
              onClick={() => handleToolClick(tool.id)}
              disabled={tool.id === 'undo' && !canUndo || tool.id === 'redo' && !canRedo}
              className={`touch-target p-3 rounded-lg transition-colors ${
                activeTool === tool.id 
                  ? 'bg-blue-100 text-blue-700' 
                  : tool.id === 'undo' && !canUndo || tool.id === 'redo' && !canRedo
                  ? 'text-gray-300 cursor-not-allowed'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
              title={tool.name}
            >
              <span className="text-xl">{tool.icon}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Mobile-optimized toolbar
  return (
    <>
      {/* Mobile Floating Toolbar */}
      <div className={`fixed bottom-4 left-4 right-4 z-40 ${className}`}>
        {/* Primary Tools Bar */}
        <div className="bg-white border border-gray-200 rounded-full shadow-lg p-2 mb-2">
          <div className="flex items-center justify-between">
            {/* Primary Tools */}
            <div className="flex space-x-1">
              {primaryTools.map((tool) => (
                <button
                  key={tool.id}
                  onClick={() => handleToolClick(tool.id)}
                  className={`touch-target w-12 h-12 rounded-full transition-colors ${
                    activeTool === tool.id 
                      ? 'bg-blue-100 text-blue-700' 
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                  title={tool.name}
                >
                  <span className="text-lg">{tool.icon}</span>
                </button>
              ))}
            </div>

            {/* Expand Button */}
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="touch-target w-12 h-12 rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
            >
              <span className="text-lg">{isExpanded ? '✕' : '⋯'}</span>
            </button>
          </div>
        </div>

        {/* Expanded Secondary Tools */}
        {isExpanded && (
          <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-3 animate-slide-up">
            <div className="grid grid-cols-4 gap-2">
              {secondaryTools.map((tool) => (
                <button
                  key={tool.id}
                  onClick={() => handleToolClick(tool.id)}
                  disabled={tool.id === 'undo' && !canUndo || tool.id === 'redo' && !canRedo}
                  className={`touch-target flex flex-col items-center p-3 rounded-lg transition-colors ${
                    activeTool === tool.id 
                      ? 'bg-blue-100 text-blue-700' 
                      : tool.id === 'undo' && !canUndo || tool.id === 'redo' && !canRedo
                      ? 'text-gray-300 cursor-not-allowed'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <span className="text-lg mb-1">{tool.icon}</span>
                  <span className="text-xs">{tool.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Color Picker Modal */}
      {showColorPicker && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-t-lg p-6 w-full max-w-md animate-slide-up">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Choose Color</h3>
              <button
                onClick={() => setShowColorPicker(false)}
                className="touch-target w-8 h-8 rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200"
              >
                ✕
              </button>
            </div>
            
            <div className="grid grid-cols-4 gap-3">
              {colors.map((color) => (
                <button
                  key={color}
                  onClick={() => handleColorChange(color)}
                  className="touch-target w-12 h-12 rounded-lg border-2 border-gray-200 hover:border-gray-400 transition-colors"
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>

            {/* Custom Color Input */}
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Custom Color
              </label>
              <input
                type="color"
                onChange={(e) => handleColorChange(e.target.value)}
                className="w-full h-12 border border-gray-300 rounded-lg cursor-pointer"
              />
            </div>
          </div>
        </div>
      )}

      {/* Text Options Modal */}
      {showTextOptions && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-t-lg p-6 w-full max-w-md animate-slide-up">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Text Options</h3>
              <button
                onClick={() => setShowTextOptions(false)}
                className="touch-target w-8 h-8 rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200"
              >
                ✕
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Font Size
                </label>
                <input
                  type="range"
                  min="12"
                  max="72"
                  defaultValue="24"
                  className="w-full"
                  onChange={(e) => {
                    if (canvas) {
                      const activeObject = canvas.getActiveObject();
                      if (activeObject && activeObject.type === 'text') {
                        (activeObject as fabric.Text).set('fontSize', Number(e.target.value));
                        canvas.renderAll();
                      }
                    }
                  }}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Font Weight
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {['normal', 'bold', 'lighter'].map((weight) => (
                    <button
                      key={weight}
                      onClick={() => {
                        if (canvas) {
                          const activeObject = canvas.getActiveObject();
                          if (activeObject && activeObject.type === 'text') {
                            (activeObject as fabric.Text).set('fontWeight', weight);
                            canvas.renderAll();
                          }
                        }
                      }}
                      className="touch-target py-2 px-3 text-sm border border-gray-300 rounded hover:bg-gray-50 capitalize"
                    >
                      {weight}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}