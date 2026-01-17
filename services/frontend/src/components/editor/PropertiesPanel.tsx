'use client';

import { useState, useEffect } from 'react';
import { fabric } from 'fabric';

interface PropertiesPanelProps {
  canvas: fabric.Canvas | null;
  className?: string;
}

export default function PropertiesPanel({ canvas, className = '' }: PropertiesPanelProps) {
  const [selectedObject, setSelectedObject] = useState<fabric.Object | null>(null);
  const [objectProperties, setObjectProperties] = useState<any>({});

  useEffect(() => {
    if (!canvas) return;

    const handleSelection = () => {
      const activeObject = canvas.getActiveObject();
      setSelectedObject(activeObject || null);
      
      if (activeObject) {
        setObjectProperties({
          left: Math.round(activeObject.left || 0),
          top: Math.round(activeObject.top || 0),
          width: Math.round(activeObject.width || 0),
          height: Math.round(activeObject.height || 0),
          scaleX: activeObject.scaleX || 1,
          scaleY: activeObject.scaleY || 1,
          angle: Math.round(activeObject.angle || 0),
          opacity: activeObject.opacity || 1,
          fill: activeObject.fill || '#000000',
          stroke: activeObject.stroke || '',
          strokeWidth: activeObject.strokeWidth || 0,
          // Text-specific properties
          fontSize: (activeObject as fabric.Text).fontSize || 20,
          fontFamily: (activeObject as fabric.Text).fontFamily || 'Inter',
          fontWeight: (activeObject as fabric.Text).fontWeight || 'normal',
          textAlign: (activeObject as fabric.Text).textAlign || 'left',
          text: (activeObject as fabric.Text).text || '',
        });
      }
    };

    const handleDeselection = () => {
      setSelectedObject(null);
      setObjectProperties({});
    };

    canvas.on('selection:created', handleSelection);
    canvas.on('selection:updated', handleSelection);
    canvas.on('selection:cleared', handleDeselection);
    canvas.on('object:modified', handleSelection);

    return () => {
      canvas.off('selection:created', handleSelection);
      canvas.off('selection:updated', handleSelection);
      canvas.off('selection:cleared', handleDeselection);
      canvas.off('object:modified', handleSelection);
    };
  }, [canvas]);

  const updateProperty = (property: string, value: any) => {
    if (!selectedObject || !canvas) return;

    (selectedObject as any).set(property, value);
    canvas.renderAll();
    
    setObjectProperties((prev: any) => ({
      ...prev,
      [property]: value
    }));
  };

  const updatePosition = (property: 'left' | 'top', value: number) => {
    if (!selectedObject || !canvas) return;

    (selectedObject as any).set(property, value);
    canvas.renderAll();
    
    setObjectProperties((prev: any) => ({
      ...prev,
      [property]: value
    }));
  };

  const updateSize = (property: 'width' | 'height', value: number) => {
    if (!selectedObject || !canvas) return;

    if (selectedObject.type === 'circle') {
      // For circles, update radius
      (selectedObject as fabric.Circle).set('radius', value / 2);
    } else {
      (selectedObject as any).set(property, value);
    }
    
    canvas.renderAll();
    
    setObjectProperties((prev: any) => ({
      ...prev,
      [property]: value
    }));
  };

  const duplicateObject = () => {
    if (!selectedObject || !canvas) return;

    selectedObject.clone((cloned: fabric.Object) => {
      cloned.set({
        left: (cloned.left || 0) + 20,
        top: (cloned.top || 0) + 20,
      });
      canvas.add(cloned);
      canvas.setActiveObject(cloned);
      canvas.renderAll();
    });
  };

  const bringToFront = () => {
    if (!selectedObject || !canvas) return;
    canvas.bringToFront(selectedObject);
    canvas.renderAll();
  };

  const sendToBack = () => {
    if (!selectedObject || !canvas) return;
    canvas.sendToBack(selectedObject);
    canvas.renderAll();
  };

  if (!selectedObject) {
    return (
      <div className={`bg-white border border-gray-200 rounded-lg shadow-sm p-4 ${className}`}>
        <div className="text-center text-gray-500 py-8">
          <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
          </svg>
          <p className="text-sm">Select an object to edit its properties</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-white border border-gray-200 rounded-lg shadow-sm ${className}`}>
      <div className="p-4 border-b border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900">Properties</h3>
        <p className="text-sm text-gray-500 capitalize">{selectedObject.type} Object</p>
      </div>

      <div className="p-4 space-y-6">
        {/* Position & Size */}
        <div>
          <h4 className="text-sm font-medium text-gray-700 mb-3">Position & Size</h4>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-500 mb-1">X Position</label>
              <input
                type="number"
                value={objectProperties.left || 0}
                onChange={(e) => updatePosition('left', Number(e.target.value))}
                className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Y Position</label>
              <input
                type="number"
                value={objectProperties.top || 0}
                onChange={(e) => updatePosition('top', Number(e.target.value))}
                className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Width</label>
              <input
                type="number"
                value={objectProperties.width || 0}
                onChange={(e) => updateSize('width', Number(e.target.value))}
                className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Height</label>
              <input
                type="number"
                value={objectProperties.height || 0}
                onChange={(e) => updateSize('height', Number(e.target.value))}
                className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Appearance */}
        <div>
          <h4 className="text-sm font-medium text-gray-700 mb-3">Appearance</h4>
          <div className="space-y-3">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Rotation (degrees)</label>
              <input
                type="range"
                min="-180"
                max="180"
                value={objectProperties.angle || 0}
                onChange={(e) => updateProperty('angle', Number(e.target.value))}
                className="w-full"
              />
              <div className="text-xs text-gray-500 text-center">{objectProperties.angle || 0}°</div>
            </div>
            
            <div>
              <label className="block text-xs text-gray-500 mb-1">Opacity</label>
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={objectProperties.opacity || 1}
                onChange={(e) => updateProperty('opacity', Number(e.target.value))}
                className="w-full"
              />
              <div className="text-xs text-gray-500 text-center">{Math.round((objectProperties.opacity || 1) * 100)}%</div>
            </div>

            <div>
              <label className="block text-xs text-gray-500 mb-1">Fill Color</label>
              <input
                type="color"
                value={objectProperties.fill || '#000000'}
                onChange={(e) => updateProperty('fill', e.target.value)}
                className="w-full h-8 border border-gray-300 rounded cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-xs text-gray-500 mb-1">Stroke Color</label>
              <input
                type="color"
                value={objectProperties.stroke || '#000000'}
                onChange={(e) => updateProperty('stroke', e.target.value)}
                className="w-full h-8 border border-gray-300 rounded cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-xs text-gray-500 mb-1">Stroke Width</label>
              <input
                type="number"
                min="0"
                max="20"
                value={objectProperties.strokeWidth || 0}
                onChange={(e) => updateProperty('strokeWidth', Number(e.target.value))}
                className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Text Properties */}
        {selectedObject.type === 'text' && (
          <div>
            <h4 className="text-sm font-medium text-gray-700 mb-3">Text Properties</h4>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Text Content</label>
                <textarea
                  value={objectProperties.text || ''}
                  onChange={(e) => updateProperty('text', e.target.value)}
                  className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                  rows={2}
                />
              </div>

              <div>
                <label className="block text-xs text-gray-500 mb-1">Font Size</label>
                <input
                  type="number"
                  min="8"
                  max="200"
                  value={objectProperties.fontSize || 20}
                  onChange={(e) => updateProperty('fontSize', Number(e.target.value))}
                  className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs text-gray-500 mb-1">Font Weight</label>
                <select
                  value={objectProperties.fontWeight || 'normal'}
                  onChange={(e) => updateProperty('fontWeight', e.target.value)}
                  className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="normal">Normal</option>
                  <option value="bold">Bold</option>
                  <option value="lighter">Light</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-gray-500 mb-1">Text Align</label>
                <select
                  value={objectProperties.textAlign || 'left'}
                  onChange={(e) => updateProperty('textAlign', e.target.value)}
                  className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Actions */}
        <div>
          <h4 className="text-sm font-medium text-gray-700 mb-3">Actions</h4>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={duplicateObject}
              className="px-3 py-2 text-sm bg-blue-50 text-blue-700 border border-blue-200 rounded hover:bg-blue-100 transition-colors"
            >
              Duplicate
            </button>
            <button
              onClick={bringToFront}
              className="px-3 py-2 text-sm bg-gray-50 text-gray-700 border border-gray-200 rounded hover:bg-gray-100 transition-colors"
            >
              Bring Forward
            </button>
            <button
              onClick={sendToBack}
              className="px-3 py-2 text-sm bg-gray-50 text-gray-700 border border-gray-200 rounded hover:bg-gray-100 transition-colors"
            >
              Send Back
            </button>
            <button
              onClick={() => {
                if (canvas && selectedObject) {
                  canvas.remove(selectedObject);
                  canvas.renderAll();
                }
              }}
              className="px-3 py-2 text-sm bg-red-50 text-red-700 border border-red-200 rounded hover:bg-red-100 transition-colors"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}