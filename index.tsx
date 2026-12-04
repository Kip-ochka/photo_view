import { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import type { MouseEvent as ReactMouseEvent, PointerEvent } from 'react';

import { Pagination } from '@sber-space-ui/react';
import { Turn } from '@sber-space-ui/icons/24/Stroke/DesignTools';
import { Remove, Plus } from '@sber-space-ui/icons/24/Stroke/UserInterface';

import { ButtonIcon } from '@sber-space-ui/button';
import {
  Container,
  ViewerContainer,
  ControlsLayer,
  ZoomControls,
  Navigation,
  ViewerWrapper,
  ScrollWrapper,
  StyledCanvas,
  AspectRatioBox,
} from './styles';

interface PhotoViewerProps {
  images?: string[];
}

interface ImageLoadResult {
  source: string;
  image: HTMLImageElement | null;
}

interface Point {
  x: number;
  y: number;
}

interface ZoomAnchor {
  image: Point;
  viewport: Point;
}

interface View {
  scale: number;
  anchor: ZoomAnchor | null;
}

const FIT_SCALE = 1;
const MAX_SCALE = 3;
const MAX_BITMAP_DIMENSION = 4096;

function captureZoomAnchor(container: HTMLDivElement, canvas: HTMLCanvasElement, point: Point): ZoomAnchor {
  const viewport = container.getBoundingClientRect();
  const image = canvas.getBoundingClientRect();

  return {
    image: {
      x: (point.x - image.left) / image.width,
      y: (point.y - image.top) / image.height,
    },
    viewport: { x: point.x - viewport.left, y: point.y - viewport.top },
  };
}

function getPinchGeometry(pointers: Map<number, Point>) {
  const [first, second] = pointers.values();
  return {
    center: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
    distance: Math.max(1, Math.hypot(first.x - second.x, first.y - second.y)),
  };
}

function PhotoViewer({ images = [] }: PhotoViewerProps) {
  const [currentIndex, setCurrentIndex] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [view, setView] = useState<View>({ scale: FIT_SCALE, anchor: null });
  const [imageResult, setImageResult] = useState<ImageLoadResult | null>(null);
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const source = images[Math.max(0, currentIndex - 1)];
  const currentImage = imageResult?.source === source ? imageResult : null;
  const loadedImage = currentImage?.image;
  const isZoomed = view.scale > FIT_SCALE;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const animationRef = useRef<number | null>(null);
  const displayedScaleRef = useRef(FIT_SCALE);
  const targetScaleRef = useRef(FIT_SCALE);
  const activePointers = useRef(new Map<number, Point>());
  const pointerTypeRef = useRef('');
  const pinchRef = useRef<{ scale: number; distance: number; image: Point } | null>(null);

  const isRotated = Math.abs(rotation % 180) === 90;
  const naturalWidth = loadedImage?.naturalWidth ?? 0;
  const naturalHeight = loadedImage?.naturalHeight ?? 0;
  const imageWidth = isRotated ? naturalHeight : naturalWidth;
  const imageHeight = isRotated ? naturalWidth : naturalHeight;
  const fit = imageWidth && imageHeight
    ? Math.min(viewportSize.width / imageWidth, viewportSize.height / imageHeight)
    : 0;
  const displayWidth = imageWidth * fit * view.scale;
  const displayHeight = imageHeight * fit * view.scale;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const measure = () => {
      setViewportSize({ width: container.offsetWidth, height: container.offsetHeight });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container, { box: 'border-box' });
    // eslint-disable-next-line consistent-return
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!source) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => setImageResult({ source, image: img });
    img.onerror = () => setImageResult({ source, image: null });
    img.src = source.startsWith('data:') ? source : `data:image/png;base64,${source}`;

    // eslint-disable-next-line consistent-return
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [source]);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !loadedImage || !fit) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Gestures resize the existing bitmap instead of redrawing it on every move.
    const pixelScale = Math.min(
      1,
      fit * MAX_SCALE * window.devicePixelRatio,
      MAX_BITMAP_DIMENSION / Math.max(imageWidth, imageHeight),
    );
    canvas.width = Math.max(1, Math.ceil(imageWidth * pixelScale));
    canvas.height = Math.max(1, Math.ceil(imageHeight * pixelScale));

    const drawWidth = loadedImage.naturalWidth * pixelScale;
    const drawHeight = loadedImage.naturalHeight * pixelScale;
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(loadedImage, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
  }, [fit, imageWidth, imageHeight, loadedImage, rotation]);

  useLayoutEffect(() => {
    displayedScaleRef.current = view.scale;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas || !view.anchor) return;

    const { image, viewport } = view.anchor;
    const viewportRect = container.getBoundingClientRect();
    const imageRect = canvas.getBoundingClientRect();
    container.scrollLeft += imageRect.left - viewportRect.left + image.x * imageRect.width - viewport.x;
    container.scrollTop += imageRect.top - viewportRect.top + image.y * imageRect.height - viewport.y;
  }, [view]);

  const stopZoomAnimation = useCallback(() => {
    if (animationRef.current === null) return;
    cancelAnimationFrame(animationRef.current);
    animationRef.current = null;
  }, []);

  useEffect(() => stopZoomAnimation, [stopZoomAnimation]);

  const zoomTo = useCallback((next: number, anchor: ZoomAnchor | null, animate: boolean) => {
    const target = Math.min(MAX_SCALE, Math.max(FIT_SCALE, next));
    stopZoomAnimation();
    targetScaleRef.current = target;

    if (!animate) {
      setView({ scale: target, anchor });
      return;
    }

    let displayedScale = displayedScaleRef.current;
    if (displayedScale === target) return;
    const tick = () => {
      const diff = target - displayedScale;
      const finished = Math.abs(diff) < 0.001;
      displayedScale = finished ? target : displayedScale + diff * 0.25;
      setView({ scale: displayedScale, anchor });
      animationRef.current = finished ? null : requestAnimationFrame(tick);
    };

    animationRef.current = requestAnimationFrame(tick);
  }, [stopZoomAnimation]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas || !loadedImage) return;

    let wheelFrame: number | null = null;
    let wheelDelta = 0;
    let point: Point;
    const flush = () => {
      wheelFrame = null;
      const delta = wheelDelta;
      wheelDelta = 0;
      if (!delta || activePointers.current.size || !canvas.clientWidth) return;

      const step = delta < 0 ? 0.15 : -0.15;
      zoomTo(targetScaleRef.current + step, captureZoomAnchor(container, canvas, point), true);
    };

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (activePointers.current.size) return;
      point = { x: e.clientX, y: e.clientY };
      wheelDelta += e.deltaY;
      if (wheelFrame === null) wheelFrame = requestAnimationFrame(flush);
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    // eslint-disable-next-line consistent-return
    return () => {
      container.removeEventListener('wheel', handleWheel);
      if (wheelFrame !== null) cancelAnimationFrame(wheelFrame);
    };
  }, [loadedImage, zoomTo]);

  const handleRotate = () => {
    if (activePointers.current.size) return;
    zoomTo(view.scale, null, false);
    setRotation((prev) => prev - 90);
  };

  const zoomFromCenter = (step: number) => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas || !displayWidth || activePointers.current.size) return;

    const rect = container.getBoundingClientRect();
    const center = { x: rect.left + container.clientWidth / 2, y: rect.top + container.clientHeight / 2 };
    zoomTo(targetScaleRef.current + step, captureZoomAnchor(container, canvas, center), true);
  };

  const handleDoubleClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !displayWidth || activePointers.current.size) return;

    const anchor = captureZoomAnchor(e.currentTarget, canvas, { x: e.clientX, y: e.clientY });
    zoomTo(targetScaleRef.current > FIT_SCALE ? FIT_SCALE : 2, anchor, true);
  };

  const handleImageChange = (index: number) => {
    const container = containerRef.current;
    for (const pointerId of activePointers.current.keys()) {
      if (container?.hasPointerCapture(pointerId)) container.releasePointerCapture(pointerId);
    }
    activePointers.current.clear();
    pinchRef.current = null;
    setIsDragging(false);
    zoomTo(FIT_SCALE, null, false);
    setCurrentIndex(index);
    setRotation(0);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !displayWidth || e.button !== 0) return;

    const pointers = activePointers.current;
    const isTouch = e.pointerType === 'touch';
    if (!isTouch && !isZoomed) return;
    if (pointers.size && (!isTouch || pointerTypeRef.current !== 'touch' || pointers.size === 2)) return;

    if (pointers.size === 0) {
      stopZoomAnimation();
      targetScaleRef.current = view.scale;
      pointerTypeRef.current = e.pointerType;
    }

    const container = e.currentTarget;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    container.setPointerCapture(e.pointerId);

    if (pointers.size === 2) {
      const { center, distance } = getPinchGeometry(pointers);
      pinchRef.current = {
        scale: targetScaleRef.current,
        distance,
        image: captureZoomAnchor(container, canvas, center).image,
      };
    }
    setIsDragging(isZoomed);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const pointers = activePointers.current;
    const previous = pointers.get(e.pointerId);
    if (!previous) return;

    const container = e.currentTarget;
    const point = { x: e.clientX, y: e.clientY };
    pointers.set(e.pointerId, point);

    const pinch = pinchRef.current;
    if (pinch) {
      const { center, distance } = getPinchGeometry(pointers);
      const rect = container.getBoundingClientRect();
      zoomTo(pinch.scale * distance / pinch.distance, {
        image: pinch.image,
        viewport: { x: center.x - rect.left, y: center.y - rect.top },
      }, false);
    } else if (isZoomed) {
      container.scrollLeft -= point.x - previous.x;
      container.scrollTop -= point.y - previous.y;
    }
  };

  const handlePointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (!activePointers.current.delete(e.pointerId)) return;
    pinchRef.current = null;
    setIsDragging(isZoomed && activePointers.current.size === 1);
  };

  return (
    <Container>
      <ViewerWrapper>
        <AspectRatioBox>
          <ViewerContainer
            ref={containerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onDoubleClick={handleDoubleClick}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onLostPointerCapture={handlePointerEnd}
            $isZoomed={isZoomed}
            $isDragging={isDragging}
          >
            <ScrollWrapper $width={displayWidth} $height={displayHeight}>
              {currentImage?.image === null && <p role="alert">Браузер не смог открыть это изображение.</p>}
              <StyledCanvas
                ref={canvasRef}
                onContextMenu={(e) => e.preventDefault()}
                style={loadedImage ? { width: displayWidth, height: displayHeight } : { display: 'none' }}
              />
            </ScrollWrapper>
          </ViewerContainer>

          <ControlsLayer>
            <ButtonIcon
              onClick={handleRotate}
              aria-label="Повернуть изображение"
              variant="ghost"
              sx={{
                position: 'absolute',
                top: '8px',
                left: '8px',
                backgroundColor: '#FFF',
                borderRadius: '8px',
                pointerEvents: 'auto',
              }}
            >
              <Turn />
            </ButtonIcon>

            <ZoomControls>
              <ButtonIcon
                variant="ghost"
                aria-label="Увеличить изображение"
                onClick={() => zoomFromCenter(0.5)}
                sx={{ borderRadius: '8px', backgroundColor: '#FFF' }}
              >
                <Plus />
              </ButtonIcon>
              <ButtonIcon
                variant="ghost"
                aria-label="Уменьшить изображение"
                onClick={() => zoomFromCenter(-0.5)}
                sx={{ borderRadius: '8px', backgroundColor: '#FFF' }}
              >
                <Remove />
              </ButtonIcon>
            </ZoomControls>
          </ControlsLayer>
        </AspectRatioBox>
      </ViewerWrapper>
      <Navigation>
        <Pagination
          variant="secondary"
          page={currentIndex}
          setPage={handleImageChange}
          count={images.length}
          totalElements={images.length}
          hideOnNullPages
        />
      </Navigation>
    </Container>
  );
}

export default PhotoViewer;
