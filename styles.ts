import styled from 'styled-components';
import { defaultTheme } from '@sber-space-ui/react';

export const Container = styled.div`
  width: calc(50% - 10px);
  height: 100%;
  aspect-ratio: 376 / 546;
  border: 1px solid ${defaultTheme.palette.static.st.base.primary};
  border-radius: 16px;
`;

export const ViewerWrapper = styled.div`
  width: 100%;
  height: calc(100% - 56px);
  display: flex;
  flex-direction: column;
`;

export const AspectRatioBox = styled.div`
  position: relative;
  width: 100%;
  height: 100%;
`;

interface ViewerContentProps {
  $isZoomed?: boolean;
  $isDragging?: boolean;
}

const getCursorStyle = (isDragging?: boolean, isZoomed?: boolean) => {
  if (!isZoomed) return 'auto';
  return isDragging ? 'grabbing' : 'grab';
};

export const ViewerContainer = styled.div<ViewerContentProps>`
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: #e5e5e5;
  border-radius: 16px 16px 0 0;
  overflow: auto;
  display: block;
  scrollbar-width: thin;

  cursor: ${({ $isDragging, $isZoomed }) => getCursorStyle($isDragging, $isZoomed)};
  touch-action: ${({ $isZoomed }) => ($isZoomed ? 'none' : 'auto')};
  user-select: none;
`;

interface ScrollWrapperProps {
  $width: number;
  $height: number;
  $isZoomed: boolean;
}

export const ScrollWrapper = styled.div<ScrollWrapperProps>`
  width: ${({ $isZoomed, $width }) => ($isZoomed ? `${$width}px` : '100%')};
  height: ${({ $isZoomed, $height }) => ($isZoomed ? `${$height}px` : '100%')};
  margin: auto;
  position: relative;
  min-height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
`;

interface StyledCanvasProps {
  $isZoomed: boolean;
}

export const StyledCanvas = styled.canvas<StyledCanvasProps>`
  ${({ $isZoomed }) => ($isZoomed ? '' : 'max-width: 100%; max-height: 100%;')}
  image-rendering: high-quality;
  display: block;
`;

export const ControlsLayer = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
  z-index: 20;
  border-radius: 8px;
`;

export const ZoomControls = styled.div`
  position: absolute;
  top: 8px;
  right: 16px;
  display: flex;
  gap: 4px;
  pointer-events: auto;
`;

export const Navigation = styled.div`
  display: flex;
  justify-content: flex-start;
  padding: 12px;
`;
