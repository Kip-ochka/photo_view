export const defaultTheme = {
  palette: {
    static: {
      st: {
        base: {
          primary: '#d9d9d9',
        },
      },
    },
  },
};

interface PaginationProps {
  variant?: 'secondary';
  page: number;
  setPage: (page: number) => void;
  count: number;
  totalElements?: number;
  hideOnNullPages?: boolean;
}

export function Pagination({ page, setPage, count, hideOnNullPages }: PaginationProps) {
  if (hideOnNullPages && count === 0) return null;

  return (
    <nav aria-label="Навигация по изображениям" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <button type="button" aria-label="Предыдущее изображение" disabled={page <= 1} onClick={() => setPage(page - 1)}>
        ‹
      </button>
      <span aria-live="polite">{count === 0 ? 0 : page} / {count}</span>
      <button type="button" aria-label="Следующее изображение" disabled={page >= count} onClick={() => setPage(page + 1)}>
        ›
      </button>
    </nav>
  );
}
