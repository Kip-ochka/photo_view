import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import type { PointerEvent } from 'react';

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

interface ZoomAnchor {
  xRatio: number;
  yRatio: number;
  viewportX: number;
  viewportY: number;
}

function PhotoViewer({ images = [] }: PhotoViewerProps) {
  const [currentIndex, setCurrentIndex] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [scale, setScale] = useState(1);
  const [animatingScale, setAnimatingScale] = useState(1);
  const [imageResult, setImageResult] = useState<ImageLoadResult | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const source = images[Math.max(0, currentIndex - 1)];
  const currentImage = imageResult?.source === source ? imageResult : null;
  const loadedImage = currentImage?.image;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const animationRef = useRef<number | null>(null);
  const isDraggingRef = useRef<boolean>(false);
  const lastPosRef = useRef({ x: 0, y: 0 });
  const wheelDeltaRef = useRef(0);
  const wheelRafRef = useRef<number | null>(null);
  const zoomAnchorRef = useRef<ZoomAnchor | null>(null);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const anchor = zoomAnchorRef.current;
    if (!container || !anchor || isDraggingRef.current) return;

    const { scrollWidth, scrollHeight } = container;

    container.scrollLeft = anchor.xRatio * scrollWidth - anchor.viewportX;
    container.scrollTop = anchor.yRatio * scrollHeight - anchor.viewportY;
  }, [canvasSize.width, canvasSize.height]);

  const captureZoomAnchor = (viewportX: number, viewportY: number): void => {
    const container = containerRef.current;
    if (!container) return;

    const scrollWidth = container.scrollWidth || container.clientWidth;
    const scrollHeigh = container.scrollHeight || container.clientHeight;

    zoomAnchorRef.current = {
      xRatio: (container.scrollLeft + viewportX) / scrollWidth,
      yRatio: (container.scrollTop + viewportY) / scrollHeigh,
      viewportX,
      viewportY,
    };
  };

  // Загрузка изображения
  useEffect(() => {
    if (!source) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      setImageResult({ source, image: img });
    };
    img.onerror = () => {
      setImageResult({ source, image: null });
    };
    img.src = source.startsWith('data:') ? source : `data:image/png;base64,${source}`;

    // eslint-disable-next-line consistent-return
    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [source]);

  // Анимация scale
  useEffect(() => {
    const LERP_FACTOR = 0.25;
    const EPSILON = 0.001;

    const tick = () => {
      setAnimatingScale((prev) => {
        const diff = scale - prev;

        if (Math.abs(diff) < EPSILON) {
          animationRef.current = null;
          return scale;
        }

        animationRef.current = requestAnimationFrame(tick);
        return prev + diff * LERP_FACTOR;
      });
    };

    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }

    animationRef.current = requestAnimationFrame(tick);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [scale]);

  // Отрисовка на canvas
  useEffect(() => {
    const preventContextMenu = (e: MouseEvent) => e.preventDefault();
    if (!canvasRef.current || !loadedImage || !containerRef.current) return;

    const canvas = canvasRef.current;
    canvas.oncontextmenu = preventContextMenu;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const container = containerRef.current.getBoundingClientRect();

    // Определяем угол поворота в радианах
    const rotationRad = (rotation * Math.PI) / 180;
    const isRotated = Math.abs(rotation % 180) === 90;

    // Размеры изображения с учётом поворота
    let imgWidth = loadedImage.width;
    let imgHeight = loadedImage.height;

    if (isRotated) {
      [imgWidth, imgHeight] = [imgHeight, imgWidth];
    }

    // Вычисляем размеры для fit в контейнер
    const imgAspect = imgWidth / imgHeight;
    const containerAspect = container.width / container.height;

    let displayWidth;
    let displayHeight;

    if (imgAspect > containerAspect) {
      displayWidth = container.width;
      displayHeight = container.width / imgAspect;
    } else {
      displayHeight = container.height;
      displayWidth = container.height * imgAspect;
    }

    // Применяем анимированный scale
    displayWidth *= animatingScale;
    displayHeight *= animatingScale;

    // Сохраняем размеры для wrapper
    setCanvasSize({ width: displayWidth, height: displayHeight });

    // Устанавливаем размеры canvas
    canvas.width = displayWidth;
    canvas.height = displayHeight; // Вычисляем масштаб для отрисовки изображения на canvas
    const scaleX = displayWidth / imgWidth;
    const scaleY = displayHeight / imgHeight;
    const drawScale = Math.min(scaleX, scaleY);

    // Размеры изображения для отрисовки
    const drawWidth = loadedImage.width * drawScale;
    const drawHeight = loadedImage.height * drawScale;

    // Очищаем canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Сохраняем состояние контекста
    ctx.save();

    // Перемещаемся в центр canvas
    ctx.translate(canvas.width / 2, canvas.height / 2);

    // Поворачиваем
    ctx.rotate(rotationRad);

    // Рисуем изображение масштабированным
    ctx.drawImage(loadedImage, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);

    // Восстанавливаем состояние контекста
    ctx.restore();
  }, [loadedImage, rotation, animatingScale]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const flush = () => {
      wheelRafRef.current = null;
      const delta = wheelDeltaRef.current;
      wheelDeltaRef.current = 0;

      if (delta === 0) return;

      const step = 0.15;
      setScale((prev) => {
        const next = delta < 0 ? prev + step : prev - step;
        return Math.min(3, Math.max(1, next));
      });
    };

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();

      const rect = container.getBoundingClientRect();
      captureZoomAnchor(e.clientX - rect.left, e.clientY - rect.top);

      wheelDeltaRef.current += e.deltaY;

      if (wheelRafRef.current == null) {
        wheelRafRef.current = requestAnimationFrame(flush);
      }
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    // eslint-disable-next-line consistent-return
    return () => {
      container.removeEventListener('wheel', handleWheel);
      if (wheelRafRef.current !== null) {
        cancelAnimationFrame(wheelRafRef.current);
      }
    };
  }, []);

  const handleRotate = (): void => {
    setRotation((prev) => prev - 90);
  };

  const handleZoomIn = (): void => {
    setScale((prev) => Math.min(prev + 0.5, 3));
  };

  const handleZoomOut = (): void => {
    setScale((prev) => Math.max(prev - 0.5, 1));
  };

  const handleImageChange = (index: number): void => {
    setCurrentIndex(index);
    setRotation(0);
    setScale(1);
    setAnimatingScale(1);
    zoomAnchorRef.current = null;
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (scale <= 1) return;

    const container = containerRef.current;
    if (!container) return;

    isDraggingRef.current = true;
    setIsDragging(true);
    lastPosRef.current = { x: e.clientX, y: e.clientY };
    container.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;

    const container = containerRef.current;
    if (!container) return;

    const dx = e.clientX - lastPosRef.current.x;
    const dy = e.clientY - lastPosRef.current.y;

    container.scrollLeft -= dx;
    container.scrollTop -= dy;

    lastPosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;

    isDraggingRef.current = false;
    setIsDragging(false);

    const container = containerRef.current;
    if (!container) return;

    if (container.hasPointerCapture(e.pointerId)) {
      container.releasePointerCapture(e.pointerId);
    }

    if (container) {
      captureZoomAnchor(container.clientWidth / 2, container.clientHeight / 2);
    }
  };

  return (
    <Container>
      <ViewerWrapper>
        <AspectRatioBox>
          <ViewerContainer
            ref={containerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerUp}
            onPointerUp={handlePointerUp}
            $isZoomed={scale > 1}
            $isDragging={isDragging}
          >
            <ScrollWrapper $width={canvasSize.width} $height={canvasSize.height} $isZoomed={scale > 1}>
              {currentImage?.image === null && <p role="alert">Браузер не смог открыть это изображение.</p>}
              <StyledCanvas
                ref={canvasRef}
                $isZoomed={scale > 1}
                style={loadedImage ? undefined : { display: 'none' }}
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
                onClick={handleZoomIn}
                sx={{ borderRadius: '8px', backgroundColor: '#FFF' }}
              >
                <Plus />
              </ButtonIcon>
              <ButtonIcon
                variant="ghost"
                aria-label="Уменьшить изображение"
                onClick={handleZoomOut}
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
