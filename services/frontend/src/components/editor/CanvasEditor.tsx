'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { fabric } from 'fabric';

interface CanvasEditorProps {
  width?: number;
  height?: number;
  onCanvasChange?: (canvas: fabric.Canvas) => void;
  className?: string;
}

interface HistoryState {
  state: string;
  timestamp: number;
}

export default function CanvasEditor({ 
  width = 800, 
  height = 600, 
  onCanvasChange,
  className = ''
}: CanvasEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [canvas, setCanvas] = useState<fabric.Canvas | null>(null);
  const [history, setHistory] = useState<HistoryState[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [isLoading, setIsLoading] = useState(true);

  // Initialize canvas
  useEffect(() => {
    if (!canvasRef.current) return;

    const fabricCanvas = new fabric.Canvas(canvasRef.current, {
      width,
      height,
      backgroundColor: '#ffffff',
      selection: true,
      preserveObjectStacking: true,
    });

    // Set up canvas properties
    fabricCanvas.setDimensions({ width, height });
    
    setCanvas(fabricCanvas);
    setIsLoading(false);

    // Save initial state
    const initialState = fabricCanvas.toJSON();
    setHistory([{ state: JSON.stringify(initialState), timestamp: Date.now() }]);
    setHistoryIndex(0);

    return () => {
      fabricCanvas.dispose();
    };
  }, [width, height]);

  // Save state to history
  const saveState = useCallback(() => {
    if (!canvas) return;

    const state = canvas.toJSON();
    const newState = { state: JSON.stringify(state), timestamp: Date.now() };
    
    setHistory(prev => {
      const newHistory = prev.slice(0, historyIndex + 1);
      newHistory.push(newState);
      
      // Limit history to 50 states
      if (newHistory.length > 50) {
        newHistory.shift();
        return newHistory;
      }
      
      return newHistory;
    });
    
    setHistoryIndex(prev => prev + 1);
  }, [canvas, historyIndex]);

  // Set up canvas event listeners
  useEffect(() => {
    if (!canvas) return;

    const handleObjectModified = () => {
      saveState();
      onCanvasChange?.(canvas);
    };

    const handleObjectAdded = () => {
      // Small delay to ensure object is fully added
      setTimeout(() => {
        saveState();
        onCanvasChange?.(canvas);
      }, 10);
    };

    const handleObjectRemoved = () => {
      saveState();
      onCanvasChange?.(canvas);
    };

    canvas.on('object:modified', handleObjectModified);
    canvas.on('object:added', handleObjectAdded);
    canvas.on('object:removed', handleObjectRemoved);

    return () => {
      canvas.off('object:modified', handleObjectModified);
      canvas.off('object:added', handleObjectAdded);
      canvas.off('object:removed', handleObjectRemoved);
    };
  }, [canvas, saveState, onCanvasChange]);

  // Undo function
  const undo = useCallback(() => {
    if (!canvas || historyIndex <= 0) return;

    const prevIndex = historyIndex - 1;
    const prevState = history[prevIndex];
    
    canvas.loadFromJSON(prevState.state, () => {
      canvas.renderAll();
      setHistoryIndex(prevIndex);
      onCanvasChange?.(canvas);
    });
  }, [canvas, history, historyIndex, onCanvasChange]);

  // Redo function
  const redo = useCallback(() => {
    if (!canvas || historyIndex >= history.length - 1) return;

    const nextIndex = historyIndex + 1;
    const nextState = history[nextIndex];
    
    canvas.loadFromJSON(nextState.state, () => {
      canvas.renderAll();
      setHistoryIndex(nextIndex);
      onCanvasChange?.(canvas);
    });
  }, [canvas, history, historyIndex, onCanvasChange]);

  // Add text
  const addText = useCallback((text: string = 'Sample Text') => {
    if (!canvas) return;

    const textObject = new fabric.Text(text, {
      left: 100,
      top: 100,
      fontFamily: 'Inter, sans-serif',
      fontSize: 24,
      fill: '#000000',
    });

    canvas.add(textObject);
    canvas.setActiveObject(textObject);
    canvas.renderAll();
  }, [canvas]);

  // Add rectangle
  const addRectangle = useCallback(() => {
    if (!canvas) return;

    const rect = new fabric.Rect({
      left: 150,
      top: 150,
      width: 200,
      height: 100,
      fill: '#3b82f6',
      stroke: '#1d4ed8',
      strokeWidth: 2,
    });

    canvas.add(rect);
    canvas.setActiveObject(rect);
    canvas.renderAll();
  }, [canvas]);

  // Add circle
  const addCircle = useCallback(() => {
    if (!canvas) return;

    const circle = new fabric.Circle({
      left: 200,
      top: 200,
      radius: 50,
      fill: '#10b981',
      stroke: '#059669',
      strokeWidth: 2,
    });

    canvas.add(circle);
    canvas.setActiveObject(circle);
    canvas.renderAll();
  }, [canvas]);

  // Delete selected object
  const deleteSelected = useCallback(() => {
    if (!canvas) return;

    const activeObjects = canvas.getActiveObjects();
    if (activeObjects.length > 0) {
      activeObjects.forEach(obj => canvas.remove(obj));
      canvas.discardActiveObject();
      canvas.renderAll();
    }
  }, [canvas]);

  // Change background color
  const changeBackgroundColor = useCallback((color: string) => {
    if (!canvas) return;

    canvas.setBackgroundColor(color, () => {
      canvas.renderAll();
      saveState();
    });
  }, [canvas, saveState]);

  // Export canvas as image
  const exportAsImage = useCallback((format: 'png' | 'jpeg' = 'png') => {
    if (!canvas) return null;

    return canvas.toDataURL({
      format: format,
      quality: 1,
      multiplier: 2, // Higher resolution
    });
  }, [canvas]);

  // Expose methods to parent component
  useEffect(() => {
    if (canvas && onCanvasChange) {
      // Attach utility methods to canvas for external access
      (canvas as any).editorMethods = {
        undo,
        redo,
        addText,
        addRectangle,
        addCircle,
        deleteSelected,
        changeBackgroundColor,
        exportAsImage,
        canUndo: historyIndex > 0,
        canRedo: historyIndex < history.length - 1,
      };
      
      onCanvasChange(canvas);
    }
  }, [canvas, undo, redo, addText, addRectangle, addCircle, deleteSelected, changeBackgroundColor, exportAsImage, historyIndex, history.length, onCanvasChange]);

  if (isLoading) {
    return (
      <div className={`flex items-center justify-center bg-gray-100 ${className}`} style={{ width, height }}>
        <div className="text-gray-500">Loading canvas...</div>
      </div>
    );
  }

  return (
    <div className={`relative ${className}`}>
      <canvas
        ref={canvasRef}
        className="border border-gray-300 shadow-sm"
        style={{ maxWidth: '100%', height: 'auto' }}
      />
    </div>
  );
}