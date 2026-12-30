import { useMemo } from 'react';

function buildPageRange(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const pages = [1];
  const left = Math.max(2, currentPage - 1);
  const right = Math.min(totalPages - 1, currentPage + 1);

  if (left > 2) pages.push('left-ellipsis');
  for (let p = left; p <= right; p += 1) {
    pages.push(p);
  }
  if (right < totalPages - 1) pages.push('right-ellipsis');
  pages.push(totalPages);

  return pages;
}

export default function AdminPagination({
  currentPage = 1,
  totalItems = 0,
  itemsPerPage = 25,
  onPageChange,
  onItemsPerPageChange,
  itemLabel = 'entries',
  pageSizeOptions = [10, 25, 50, 100],
  className = '',
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / Math.max(1, itemsPerPage)));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const pages = useMemo(() => buildPageRange(safePage, totalPages), [safePage, totalPages]);

  if (totalItems <= 0) return null;

  const startEntry = (safePage - 1) * itemsPerPage + 1;
  const endEntry = Math.min(safePage * itemsPerPage, totalItems);

  return (
    <div
      className={`mt-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-gray-200/80 px-5 py-3.5 bg-gray-50/60 ${className}`}
    >
      <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500 font-semibold">
        <p>
          Showing <span className="text-gray-900 font-bold">{startEntry}</span> to{' '}
          <span className="text-gray-900 font-bold">{endEntry}</span> of{' '}
          <span className="text-gray-900 font-bold">{totalItems}</span> {itemLabel}
        </p>

        {typeof onItemsPerPageChange === 'function' && (
          <label className="inline-flex items-center gap-1.5 text-xs text-gray-500 font-semibold">
            <span>Rows:</span>
            <select
              value={itemsPerPage}
              onChange={(e) => {
                onItemsPerPageChange(Number(e.target.value));
                onPageChange(1);
              }}
              className="px-2 py-1 bg-white border border-gray-200 rounded-lg text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 cursor-pointer"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="flex items-center justify-between sm:justify-end gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          disabled={safePage <= 1}
          className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-bold text-gray-700 bg-white hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-2xs"
        >
          Prev
        </button>

        <div className="flex items-center gap-1 overflow-x-auto">
          {pages.map((item) =>
            typeof item === 'string' ? (
              <span key={item} className="px-2 text-xs font-bold text-gray-400 select-none">
                ...
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => onPageChange(item)}
                className={`min-w-[32px] h-8 px-2 rounded-lg text-xs font-bold transition-all ${
                  safePage === item
                    ? 'bg-primary-600 text-white shadow-2xs'
                    : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-100'
                }`}
              >
                {item}
              </button>
            )
          )}
        </div>

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          disabled={safePage >= totalPages}
          className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-bold text-gray-700 bg-white hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-2xs"
        >
          Next
        </button>
      </div>
    </div>
  );
}
