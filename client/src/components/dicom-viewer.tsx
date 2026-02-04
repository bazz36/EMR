import { useState, useEffect, useRef, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Separator } from "@/components/ui/separator";
import { 
  ZoomIn, 
  ZoomOut, 
  Move, 
  RotateCcw, 
  Sun, 
  Contrast, 
  Maximize2,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Ruler,
  X,
  Loader2,
  Image as ImageIcon
} from "lucide-react";

interface DicomImage {
  id: string;
  studyId: string;
  imageData: string;
  fileName?: string;
  instanceNumber?: number;
  rows?: number;
  columns?: number;
  windowCenter?: number;
  windowWidth?: number;
}

interface DicomViewerProps {
  images: DicomImage[];
  studyDescription?: string;
  modality?: string;
  bodyPart?: string;
  onClose?: () => void;
}

type ViewerTool = 'scroll' | 'zoom' | 'pan' | 'windowLevel' | 'measure';

export default function DicomViewer({ 
  images, 
  studyDescription, 
  modality, 
  bodyPart,
  onClose 
}: DicomViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [windowLevel, setWindowLevel] = useState({ center: 40, width: 400 });
  const [rotation, setRotation] = useState(0);
  const [activeTool, setActiveTool] = useState<ViewerTool>('scroll');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const playIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const currentImage = images[currentIndex];

  const renderImage = useCallback(() => {
    if (!canvasRef.current || !currentImage?.imageData) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsLoading(true);

    const img = new Image();
    img.onload = () => {
      const containerWidth = containerRef.current?.clientWidth || 800;
      const containerHeight = containerRef.current?.clientHeight || 600;
      
      const imgAspect = img.width / img.height;
      const containerAspect = containerWidth / containerHeight;
      
      let drawWidth, drawHeight;
      if (imgAspect > containerAspect) {
        drawWidth = containerWidth * zoom;
        drawHeight = (containerWidth / imgAspect) * zoom;
      } else {
        drawHeight = containerHeight * zoom;
        drawWidth = (containerHeight * imgAspect) * zoom;
      }

      canvas.width = containerWidth;
      canvas.height = containerHeight;

      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.save();
      ctx.translate(canvas.width / 2 + panOffset.x, canvas.height / 2 + panOffset.y);
      ctx.rotate((rotation * Math.PI) / 180);
      
      ctx.filter = `brightness(${1 + (windowLevel.center - 40) / 100}) contrast(${windowLevel.width / 400})`;
      
      ctx.drawImage(
        img, 
        -drawWidth / 2, 
        -drawHeight / 2, 
        drawWidth, 
        drawHeight
      );
      ctx.restore();

      setIsLoading(false);
    };

    img.onerror = () => {
      setIsLoading(false);
      ctx.fillStyle = '#1a1a2e';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#fff';
      ctx.font = '16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Unable to load image', canvas.width / 2, canvas.height / 2);
    };

    if (currentImage.imageData.startsWith('data:')) {
      img.src = currentImage.imageData;
    } else {
      img.src = `data:image/png;base64,${currentImage.imageData}`;
    }
  }, [currentImage, zoom, panOffset, rotation, windowLevel]);

  useEffect(() => {
    renderImage();
  }, [renderImage]);

  useEffect(() => {
    const handleResize = () => renderImage();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [renderImage]);

  useEffect(() => {
    if (isPlaying && images.length > 1) {
      playIntervalRef.current = setInterval(() => {
        setCurrentIndex(prev => (prev + 1) % images.length);
      }, 200);
    } else if (playIntervalRef.current) {
      clearInterval(playIntervalRef.current);
    }
    return () => {
      if (playIntervalRef.current) clearInterval(playIntervalRef.current);
    };
  }, [isPlaying, images.length]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (activeTool === 'pan' || activeTool === 'windowLevel') {
      setIsDragging(true);
      setDragStart({ x: e.clientX, y: e.clientY });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;

    const deltaX = e.clientX - dragStart.x;
    const deltaY = e.clientY - dragStart.y;

    if (activeTool === 'pan') {
      setPanOffset(prev => ({
        x: prev.x + deltaX,
        y: prev.y + deltaY
      }));
    } else if (activeTool === 'windowLevel') {
      setWindowLevel(prev => ({
        center: Math.max(-1000, Math.min(1000, prev.center + deltaY)),
        width: Math.max(1, Math.min(4000, prev.width + deltaX * 2))
      }));
    }

    setDragStart({ x: e.clientX, y: e.clientY });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (activeTool === 'scroll' && images.length > 1) {
      setCurrentIndex(prev => {
        const newIndex = prev + (e.deltaY > 0 ? 1 : -1);
        return Math.max(0, Math.min(images.length - 1, newIndex));
      });
    } else if (activeTool === 'zoom') {
      setZoom(prev => Math.max(0.25, Math.min(4, prev + (e.deltaY > 0 ? -0.1 : 0.1))));
    }
  };

  const resetView = () => {
    setZoom(1);
    setPanOffset({ x: 0, y: 0 });
    setRotation(0);
    setWindowLevel({ center: 40, width: 400 });
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const tools: { id: ViewerTool; icon: any; label: string }[] = [
    { id: 'scroll', icon: ChevronLeft, label: 'Scroll' },
    { id: 'zoom', icon: ZoomIn, label: 'Zoom' },
    { id: 'pan', icon: Move, label: 'Pan' },
    { id: 'windowLevel', icon: Contrast, label: 'Window/Level' },
  ];

  if (!images || images.length === 0) {
    return (
      <Card className="bg-slate-900 text-white">
        <CardContent className="flex flex-col items-center justify-center h-96">
          <ImageIcon className="h-16 w-16 text-slate-600 mb-4" />
          <p className="text-slate-400">No images to display</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div 
      ref={containerRef}
      className={`flex flex-col bg-slate-900 rounded-lg overflow-hidden ${isFullscreen ? 'fixed inset-0 z-50' : ''}`}
    >
      <div className="flex items-center justify-between px-4 py-2 bg-slate-800 border-b border-slate-700">
        <div className="flex items-center gap-3">
          <Badge variant="outline" className="text-indigo-400 border-indigo-500">
            {modality || 'DICOM'}
          </Badge>
          {bodyPart && (
            <Badge variant="outline" className="text-violet-400 border-violet-500">
              {bodyPart}
            </Badge>
          )}
          <span className="text-slate-300 text-sm">
            {studyDescription || 'Medical Image'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-400 text-sm">
            Image {currentIndex + 1} of {images.length}
          </span>
          {onClose && (
            <Button variant="ghost" size="icon" onClick={onClose} className="text-slate-400 hover:text-white">
              <X className="h-5 w-5" />
            </Button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 px-4 py-2 bg-slate-800/50 border-b border-slate-700">
        {tools.map(tool => (
          <Button
            key={tool.id}
            variant={activeTool === tool.id ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTool(tool.id)}
            className={activeTool === tool.id ? "bg-indigo-600" : "text-slate-400"}
            title={tool.label}
          >
            <tool.icon className="h-4 w-4 mr-1" />
            {tool.label}
          </Button>
        ))}

        <Separator orientation="vertical" className="h-6 bg-slate-600" />

        <Button variant="ghost" size="icon" onClick={() => setZoom(z => Math.min(4, z + 0.25))} title="Zoom In">
          <ZoomIn className="h-4 w-4 text-slate-400" />
        </Button>
        <Button variant="ghost" size="icon" onClick={() => setZoom(z => Math.max(0.25, z - 0.25))} title="Zoom Out">
          <ZoomOut className="h-4 w-4 text-slate-400" />
        </Button>
        <Button variant="ghost" size="icon" onClick={() => setRotation(r => r - 90)} title="Rotate Left">
          <RotateCcw className="h-4 w-4 text-slate-400" />
        </Button>
        <Button variant="ghost" size="icon" onClick={resetView} title="Reset View">
          <Sun className="h-4 w-4 text-slate-400" />
        </Button>
        <Button variant="ghost" size="icon" onClick={toggleFullscreen} title="Fullscreen">
          <Maximize2 className="h-4 w-4 text-slate-400" />
        </Button>

        {images.length > 1 && (
          <>
            <Separator orientation="vertical" className="h-6 bg-slate-600" />
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => setIsPlaying(!isPlaying)}
              title={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? (
                <Pause className="h-4 w-4 text-slate-400" />
              ) : (
                <Play className="h-4 w-4 text-slate-400" />
              )}
            </Button>
          </>
        )}
      </div>

      <div className="relative flex-1 min-h-[500px] bg-black">
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-10">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
          </div>
        )}
        <canvas
          ref={canvasRef}
          className="w-full h-full cursor-crosshair"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
        />

        {images.length > 1 && (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white"
              onClick={() => setCurrentIndex(Math.max(0, currentIndex - 1))}
              disabled={currentIndex === 0}
            >
              <ChevronLeft className="h-6 w-6" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white"
              onClick={() => setCurrentIndex(Math.min(images.length - 1, currentIndex + 1))}
              disabled={currentIndex === images.length - 1}
            >
              <ChevronRight className="h-6 w-6" />
            </Button>
          </>
        )}

        <div className="absolute bottom-4 left-4 text-white text-xs font-mono bg-black/70 px-2 py-1 rounded">
          <div>Zoom: {(zoom * 100).toFixed(0)}%</div>
          <div>WL: C{windowLevel.center} W{windowLevel.width}</div>
          <div>Rotation: {rotation}°</div>
        </div>
      </div>

      {images.length > 1 && (
        <div className="px-4 py-3 bg-slate-800 border-t border-slate-700">
          <div className="flex items-center gap-4">
            <span className="text-slate-400 text-sm min-w-[80px]">
              {currentIndex + 1} / {images.length}
            </span>
            <Slider
              value={[currentIndex]}
              min={0}
              max={images.length - 1}
              step={1}
              onValueChange={([val]) => setCurrentIndex(val)}
              className="flex-1"
            />
          </div>
        </div>
      )}
    </div>
  );
}
