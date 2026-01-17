'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { fabric } from 'fabric';

interface MobileCanvasEditorProps {
  width?: number;
  height?: number;
  onCanvasChange?: (canvas: fabric.Canvas) => void;
  className?: string;
}

export default function MobileCanvasEditor({ 
  width = 800, 
  height = 600, 
  onCanvasChange,
  className = ''
}: MobileCanvasEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvas, setCanvas] = useState<fabric.Canvas | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [scale, setScale] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [lastPanPoint, setLastPanPoint] = useState({ x: 0, y: 0 });

  // Detect mobile device
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Calculate responsive canvas size
  const getResponsiveSize = useCallback(() => {
    if (!containerRef.current) return { width, height };
    
    const container = containerRef.current;
    const containerWidth = container.clientWidth - 32; // Account for padding
    const containerHeight = window.innerHeight * 0.6; // Use 60% of viewport height on mobile
    
    if (isMobile) {
      const scaleX = containerWidth / width;
      const scaleY = containerHeight / height;
      const scale = Math.min(scaleX, scaleY, 1); // Don't scale up
      
      return {
        width: width * scale,
        height: height * scale,
        scale
      };
    }
    
    return { width, height, scale: 1 };
  }, [width, height, isMobile]);

  // Initialize canvas
  useEffect(() => {
    if (!canvasRef.current) return;

    const responsiveSize = getResponsiveSize();
    
    const fabricCanvas = new fabric.Canvas(canvasRef.current, {
      width: responsiveSize.width,
      height: responsiveSize.height,
      backgroundColor: '#ffffff',
      selection: true,
      preserveObjectStacking: true,
    });

    // Mobile-specific configurations
    if (isMobile) {
      // Enable touch interactions
      fabricCanvas.allowTouchScrolling = true;
      
      // Adjust selection and control sizes for touch
      fabric.Object.prototype.set({
        borderColor: '#3b82f6',
        borderScaleFactor: 2,
        cornerColor: '#3b82f6',
        cornerSize: 12,
        transparentCorners: false,
        cornerStyle: 'circle'
      });

      // Add touch-friendly selection behavior
      fabricCanvas.on('selection:created', () => {
        // Haptic feedback if available
        if (navigator.vibrate) {
          navigator.vibrate(50);
        }
      });
    }

    setCanvas(fabricCanvas);
    setScale(responsiveSize.scale || 1);
    setIsLoading(false);

    return () => {
      fabricCanvas.dispose();
    };
  }, [width, height, isMobile, getResponsiveSize]);

  // Handle canvas methods
  useEffect(() => {
    if (!canvas) return;

    const addText = (text: string = 'Tap to edit') => {
      const textObject = new fabric.Text(text, {
        left: 50,
        top: 50,
        fontFamily: 'Inter, sans-serif',
        fontSize: isMobile ? 20 : 24,
        fill: '#000000',
      });

      canvas.add(textObject);
      canvas.setActiveObject(textObject);
      canvas.renderAll();
    };

    const addRectangle = () => {
      const rect = new fabric.Rect({
        left: 75,
        top: 75,
        width: isMobile ? 120 : 200,
        height: isMobile ? 80 : 100,
        fill: '#3b82f6',
        stroke: '#1d4ed8',
        strokeWidth: 2,
      });

      canvas.add(rect);
      canvas.setActiveObject(rect);
      canvas.renderAll();
    };

    const addCircle = () => {
      const circle = new fabric.Circle({
        left: 100,
        top: 100,
        radius: isMobile ? 40 : 50,
        fill: '#10b981',
        stroke: '#059669',
        strokeWidth: 2,
      });

      canvas.add(circle);
      canvas.setActiveObject(circle);
      canvas.renderAll();
    };

    const deleteSelected = () => {
      const activeObjects = canvas.getActiveObjects();
      if (activeObjects.length > 0) {
        activeObjects.forEach(obj => canvas.remove(obj));
        canvas.discardActiveObject();
        canvas.renderAll();
        
        // Haptic feedback
        if (navigator.vibrate) {
          navigator.vibrate(100);
        }
      }
    };

    const exportAsImage = (format: 'png' | 'jpeg' = 'png') => {
      return canvas.toDataURL({
        format: format,
        quality: 1,
        multiplier: 2,
      });
    };

    // Attach methods to canvas
    (canvas as any).editorMethods = {
      addText,
      addRectangle,
      addCircle,
      deleteSelected,
      exportAsImage,
    };

    onCanvasChange?.(canvas);
  }, [canvas, isMobile, onCanvasChange]);

  // Touch and pan handling for mobile
  useEffect(() => {
    if (!canvas || !isMobile) return;

    let isTouch = false;
    let touchStartTime = 0;

    const handleTouchStart = (e: TouchEvent) => {
      isTouch = true;
      touchStartTime = Date.now();
      
      if (e.touches.length === 2) {
        // Two-finger touch - start panning
        e.preventDefault();
        setIsPanning(true);
        const touch1 = e.touches[0];
        const touch2 = e.touches[1];
        const centerX = (touch1.clientX + touch2.clientX) / 2;
        const centerY = (touch1.clientY + touch2.clientY) / 2;
        setLastPanPoint({ x: centerX, y: centerY });
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && isPanning) {
        e.preventDefault();
        const touch1 = e.touches[0];
        const touch2 = e.touches[1];
        const centerX = (touch1.clientX + touch2.clientX) / 2;
        const centerY = (touch1.clientY + touch2.clientY) / 2;
        
        const deltaX = centerX - lastPanPoint.x;
        const deltaY = centerY - lastPanPoint.y;
        
        setPanOffset(prev => ({
          x: prev.x + deltaX,
          y: prev.y + deltaY
        }));
        
        setLastPanPoint({ x: centerX, y: centerY });
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      const touchDuration = Date.now() - touchStartTime;
      
      if (e.touches.length === 0) {
        setIsPanning(false);
        
        // Long press detection for context menu
        if (touchDuration > 500 && isTouch) {
          // Show context menu or properties
          if (navigator.vibrate) {
            navigator.vibrate(200);
          }
        }
      }
      
      isTouch = false;
    };

    const canvasElement = (canvas as any).upperCanvasEl;
    canvasElement.addEventListener('touchstart', handleTouchStart, { passive: false });
    canvasElement.addEventListener('touchmove', handleTouchMove, { passive: false });
    canvasElement.addEventListener('touchend', handleTouchEnd);

    return () => {
      canvasElement.removeEventListener('touchstart', handleTouchStart);
      canvasElement.removeEventListener('touchmove', handleTouchMove);
      canvasElement.removeEventListener('touchend', handleTouchEnd);
    };
  }, [canvas, isMobile, isPanning, lastPanPoint]);

  // Handle double-tap to edit text
  useEffect(() => {
    if (!canvas || !isMobile) return;

    let lastTap = 0;

    const handleDoubleTap = (e: fabric.IEvent) => {
      const now = Date.now();
      const timeSinceLastTap = now - lastTap;
      
      if (timeSinceLastTap < 300 && timeSinceLastTap > 0) {
        // Double tap detected
        const target = e.target;
        if (target && target.type === 'text') {
          // Enter text editing mode
          (target as any).enterEditing();
          canvas.renderAll();
          
          // Haptic feedback
          if (navigator.vibrate) {
            navigator.vibrate([50, 50, 50]);
          }
        }
      }
      
      lastTap = now;
    };

    canvas.on('mouse:down', handleDoubleTap);

    return () => {
      canvas.off('mouse:down', handleDoubleTap);
    };
  }, [canvas, isMobile]);

  if (isLoading) {
    return (
      <div className={`flex items-center justify-center bg-gray-100 ${className}`} style={{ width, height }}>
        <div className="text-gray-500">Loading canvas...</div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className={`relative overflow-hidden ${className}`}>
      <div 
        className="relative"
        style={{
          transform: `translate(${panOffset.x}px, ${panOffset.y}px)`,
          transition: isPanning ? 'none' : 'transform 0.2s ease-out'
        }}
      >
        <canvas
          ref={canvasRef}
          className="border border-gray-300 shadow-sm touch-none"
          style={{ 
            maxWidth: '100%', 
            height: 'auto',
            touchAction: 'none' // Prevent default touch behaviors
          }}
        />
      </div>

      {/* Mobile-specific UI overlays */}
      {isMobile && (
        <>
          {/* Zoom controls */}
          <div className="absolute top-2 right-2 flex flex-col space-y-1">
            <button
              onClick={() => setScale(prev => Math.min(prev * 1.2, 3))}
              className="w-8 h-8 bg-white bg-opacity-90 rounded-full shadow-md flex items-center justify-center text-sm font-bold"
            >
              +
            </button>
            <button
              onClick={() => setScale(prev => Math.max(prev / 1.2, 0.5))}
              className="w-8 h-8 bg-white bg-opacity-90 rounded-full shadow-md flex items-center justify-center text-sm font-bold"
            >
              −
            </button>
          </div>

          {/* Pan hint */}
          {!isPanning && (
            <div className="absolute bottom-2 left-2 bg-black bg-opacity-75 text-white text-xs px-2 py-1 rounded">
              Two fingers to pan
            </div>
          )}
        </>
      )}
    </div>
  );
}