'use client';

import { useState } from 'react';
import { fabric } from 'fabric';

interface EditorToolbarProps {
  canvas: fabric.Canvas | null;
  onToolSelect?: (tool: string) => void;
  className?: string;
}

interface ColorPalette {
  name: string;
  colors: string[];
}

export default function EditorToolbar({ canvas, onToolSelect, className = '' }: EditorToolbarProps) {
  const [activeTool, setActiveTool] = useState<string>('select');
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showTextOptions, setShowTextOptions] = useState(false);

  const colorPalettes: ColorPalette[] = [
    {
      name: 'Primary',
      colors: ['#3b82f6', '#1d4ed8', '#1e40af', '#1e3a8a']
    },
    {
      name: 'Success',
      colors: ['#10b981', '#059669', '#047857', '#065f46']
    },
    {
      name: 'Warning',
      colors: ['#f59e0b', '#d97706', '#b45309', '#92400e']
    },
    {
      name: 'Danger',
      colors: ['#ef4444', '#dc2626', '#b91c1c', '#991b1b']
    },
    {
      name: 'Neutral',
      colors: ['#6b7280', '#4b5563', '#374151', '#1f2937']
    }
  ];

  const fontSizes = [12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 64];
  const fontFamilies = [
    'Inter, sans-serif',
    'Georgia, serif',
    'Times New Roman, serif',
    'Arial, sans-serif',
    'Helvetica, sans-serif',
    'Courier New, monospace'
  ];

  const handleToolClick = (tool: string) => {
    setActiveTool(tool);
    onToolSelect?.(tool);

    if (!canvas) return;

    const methods = (canvas as any).editorMethods;
    if (!methods) return;

    switch (tool) {
      case 'text':
        methods.addText('Click to edit');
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
      // Change background color if no object is selected
      const methods = (canvas as any).editorMethods;
      if (methods) {
        methods.changeBackgroundColor(color);
      }
    }
    setShowColorPicker(false);
  };

  const handleFontSizeChange = (fontSize: number) => {
    if (!canvas) return;

    const activeObject = canvas.getActiveObject();
    if (activeObject && activeObject.type === 'text') {
      (activeObject as fabric.Text).set('fontSize', fontSize);
      canvas.renderAll();
    }
  };

  const handleFontFamilyChange = (fontFamily: string) => {
    if (!canvas) return;

    const activeObject = canvas.getActiveObject();
    if (activeObject && activeObject.type === 'text') {
      (activeObject as fabric.Text).set('fontFamily', fontFamily);
      canvas.renderAll();
    }
  };

  const canUndo = canvas && (canvas as any).editorMethods?.canUndo;
  const canRedo = canvas && (canvas as any).editorMethods?.canRedo;

  return (
    <div className={`bg-white border border-gray-200 rounded-lg shadow-sm p-4 ${className}`}>
      {/* Main Tools */}
      <div className="flex flex-wrap gap-2 mb-4">
        <button
          onClick={() => handleToolClick('select')}
          className={`p-2 rounded-md transition-colors ${
            activeTool === 'select' 
              ? 'bg-blue-100 text-blue-700' 
              : 'text-gray-600 hover:bg-gray-100'
          }`}
          title="Select Tool"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
          </svg>
        </button>

        <button
          onClick={() => handleToolClick('text')}
          className={`p-2 rounded-md transition-colors ${
            activeTool === 'text' 
              ? 'bg-blue-100 text-blue-700' 
              : 'text-gray-600 hover:bg-gray-100'
          }`}
          title="Add Text"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h7" />
          </svg>
        </button>

        <button
          onClick={() => handleToolClick('rectangle')}
          className={`p-2 rounded-md transition-colors ${
            activeTool === 'rectangle' 
              ? 'bg-blue-100 text-blue-700' 
              : 'text-gray-600 hover:bg-gray-100'
          }`}
          title="Add Rectangle"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V6z" />
          </svg>
        </button>

        <button
          onClick={() => handleToolClick('circle')}
          className={`p-2 rounded-md transition-colors ${
            activeTool === 'circle' 
              ? 'bg-blue-100 text-blue-700' 
              : 'text-gray-600 hover:bg-gray-100'
          }`}
          title="Add Circle"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="10" strokeWidth={2} />
          </svg>
        </button>

        <div className="w-px bg-gray-300 mx-2"></div>

        <button
          onClick={() => setShowColorPicker(!showColorPicker)}
          className="p-2 rounded-md text-gray-600 hover:bg-gray-100 transition-colors"
          title="Colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v14a4 4 0 01-4 4zM21 5a2 2 0 00-2-2h-4a2 2 0 00-2 2v14a4 4 0 004 4h4a2 2 0 002-2V5z" />
          </svg>
        </button>

        <button
          onClick={() => setShowTextOptions(!showTextOptions)}
          className="p-2 rounded-md text-gray-600 hover:bg-gray-100 transition-colors"
          title="Text Options"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
        </button>

        <div className="w-px bg-gray-300 mx-2"></div>

        <button
          onClick={() => handleToolClick('undo')}
          disabled={!canUndo}
          className={`p-2 rounded-md transition-colors ${
            canUndo 
              ? 'text-gray-600 hover:bg-gray-100' 
              : 'text-gray-300 cursor-not-allowed'
          }`}
          title="Undo"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
          </svg>
        </button>

        <button
          onClick={() => handleToolClick('redo')}
          disabled={!canRedo}
          className={`p-2 rounded-md transition-colors ${
            canRedo 
              ? 'text-gray-600 hover:bg-gray-100' 
              : 'text-gray-300 cursor-not-allowed'
          }`}
          title="Redo"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 10h-10a8 8 0 00-8 8v2m18-10l-6-6m6 6l-6 6" />
          </svg>
        </button>

        <button
          onClick={() => handleToolClick('delete')}
          className="p-2 rounded-md text-red-600 hover:bg-red-50 transition-colors"
          title="Delete Selected"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        </button>
      </div>

      {/* Color Picker */}
      {showColorPicker && (
        <div className="mb-4 p-3 bg-gray-50 rounded-md">
          <h4 className="text-sm font-medium text-gray-700 mb-2">Colors</h4>
          <div className="space-y-2">
            {colorPalettes.map((palette) => (
              <div key={palette.name}>
                <p className="text-xs text-gray-500 mb-1">{palette.name}</p>
                <div className="flex gap-1">
                  {palette.colors.map((color) => (
                    <button
                      key={color}
                      onClick={() => handleColorChange(color)}
                      className="w-8 h-8 rounded border-2 border-gray-200 hover:border-gray-400 transition-colors"
                      style={{ backgroundColor: color }}
                      title={color}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Text Options */}
      {showTextOptions && (
        <div className="mb-4 p-3 bg-gray-50 rounded-md">
          <h4 className="text-sm font-medium text-gray-700 mb-2">Text Options</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Font Size</label>
              <select
                onChange={(e) => handleFontSizeChange(Number(e.target.value))}
                className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                {fontSizes.map((size) => (
                  <option key={size} value={size}>{size}px</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Font Family</label>
              <select
                onChange={(e) => handleFontFamilyChange(e.target.value)}
                className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                {fontFamilies.map((font) => (
                  <option key={font} value={font}>{font.split(',')[0]}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}