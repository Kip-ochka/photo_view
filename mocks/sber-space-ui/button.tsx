import type { ButtonHTMLAttributes, CSSProperties } from 'react';

interface ButtonIconProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'ghost';
  sx?: CSSProperties;
}

export function ButtonIcon({ children, variant, sx, style, type = 'button', ...props }: ButtonIconProps) {
  return (
    <button
      {...props}
      type={type}
      data-variant={variant}
      style={{
        display: 'inline-grid',
        placeItems: 'center',
        width: 32,
        height: 32,
        padding: 0,
        border: 0,
        background: 'transparent',
        cursor: 'pointer',
        ...style,
        ...sx,
      }}
    >
      {children}
    </button>
  );
}
