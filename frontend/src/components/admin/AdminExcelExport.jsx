import { useState, useEffect, useRef, useMemo } from 'react';
import { FiCalendar, FiDownload, FiX, FiCheck } from 'react-icons/fi';
import {
  toLocalDateInputValue,
  filterRecordsByDate,
  getExportDateTag,
} from '../../utils/excelExport';

export default function AdminExcelExport({
  records = [],
  getDate,
  dateFieldOptions,
  onExport,
  itemLabel = 'records',
  buttonLabel = 'Excel Export',
  buttonClassName = '',
}) {
  const todayStr = toLocalDateInputValue(new Date());
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState('all'); // 'all' | 'single' | 'range'
  const [singleDate, setSingleDate] = useState(todayStr);
  const [fromDate, setFromDate] = useState(todayStr);
  const [toDate, setToDate] = useState(todayStr);
  const [selectedDateField, setSelectedDateField] = useState(
    dateFieldOptions?.[0]?.key || 'default'
  );
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const effectiveGetDate = useMemo(() => {
    if (dateFieldOptions && dateFieldOptions.length > 0) {
      const found = dateFieldOptions.find((o) => o.key === selectedDateField) || dateFieldOptions[0];
      if (found?.getDate) return found.getDate;
    }
    return getDate || ((r) => r?.createdAt || r?.updatedAt);
  }, [dateFieldOptions, selectedDateField, getDate]);

  const isRangeInvalid =
    mode === 'range' && fromDate && toDate && fromDate > toDate;

  const filteredRecords = useMemo(() => {
    if (isRangeInvalid) return [];
    return filterRecordsByDate(records, {
      mode,
      singleDate,
      fromDate,
      toDate,
      getDate: effectiveGetDate,
    });
  }, [records, mode, singleDate, fromDate, toDate, effectiveGetDate, isRangeInvalid]);

  const applyPreset = (preset) => {
    const now = new Date();
    const today = toLocalDateInputValue(now);

    if (preset === 'today') {
      setMode('single');
      setSingleDate(today);
      return;
    }
    if (preset === '7d') {
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      setMode('range');
      setFromDate(toLocalDateInputValue(start));
      setToDate(today);
      return;
    }
    if (preset === '30d') {
      const start = new Date(now);
      start.setDate(start.getDate() - 29);
      setMode('range');
      setFromDate(toLocalDateInputValue(start));
      setToDate(today);
      return;
    }
    if (preset === 'month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      setMode('range');
      setFromDate(toLocalDateInputValue(start));
      setToDate(today);
      return;
    }
    setMode('all');
  };

  const handleDownload = () => {
    if (isRangeInvalid || filteredRecords.length === 0) return;
    const dateTag = getExportDateTag({ mode, singleDate, fromDate, toDate });
    onExport({
      filteredRecords,
      mode,
      singleDate,
      fromDate,
      toDate,
      dateTag,
    });
    setOpen(false);
  };

  return (
    <div className="relative inline-block" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs shrink-0 ${buttonClassName}`}
      >
        <FiCalendar className="text-sm shrink-0" />
        <span>{buttonLabel}</span>
        <FiDownload className="text-xs opacity-90 shrink-0" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-[360px] bg-white rounded-2xl border border-gray-200/90 shadow-2xl z-50 overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 bg-emerald-50/70 border-b border-emerald-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shadow-2xs">
                <FiCalendar className="text-xs" />
              </div>
              <div>
                <h4 className="text-xs font-black text-gray-900">Export Excel (.xlsx)</h4>
                <p className="text-[10px] font-semibold text-emerald-700">
                  Filter by date or date range before download
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-7 h-7 rounded-lg bg-white text-gray-400 hover:text-gray-700 border border-gray-200/80 flex items-center justify-center transition-colors"
              aria-label="Close export menu"
            >
              <FiX className="text-xs" />
            </button>
          </div>

          <div className="p-4 space-y-3.5 text-xs">
            {/* Optional Date Field Selector */}
            {dateFieldOptions && dateFieldOptions.length > 1 && (
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1">
                  Filter Date Basis
                </label>
                <div className="grid grid-cols-2 gap-1.5 bg-gray-100 p-1 rounded-xl">
                  {dateFieldOptions.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setSelectedDateField(opt.key)}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all ${
                        selectedDateField === opt.key
                          ? 'bg-white text-gray-900 shadow-2xs'
                          : 'text-gray-500 hover:text-gray-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Mode Selector */}
            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1">
                Download Mode
              </label>
              <div className="grid grid-cols-3 gap-1 bg-gray-100 p-1 rounded-xl">
                {[
                  { id: 'all', label: 'All Dates' },
                  { id: 'single', label: 'By Date' },
                  { id: 'range', label: 'From - To' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMode(opt.id)}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all ${
                      mode === opt.id
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Calendar Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'today', label: 'Today' },
                { id: '7d', label: 'Last 7 Days' },
                { id: '30d', label: 'Last 30 Days' },
                { id: 'month', label: 'This Month' },
              ].map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  className="px-2.5 py-1 rounded-lg bg-gray-50 hover:bg-emerald-50 hover:text-emerald-700 border border-gray-200/80 hover:border-emerald-200 text-[11px] font-bold text-gray-600 transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Single Date Calendar */}
            {mode === 'single' && (
              <div className="p-3 rounded-xl bg-gray-50 border border-gray-200/80 space-y-1.5">
                <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500">
                  Select Date
                </label>
                <input
                  type="date"
                  value={singleDate}
                  onChange={(e) => setSingleDate(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>
            )}

            {/* Date Range (From -> To) Calendars */}
            {mode === 'range' && (
              <div className="p-3 rounded-xl bg-gray-50 border border-gray-200/80 grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 mb-1">
                    From Date
                  </label>
                  <input
                    type="date"
                    value={fromDate}
                    max={toDate || undefined}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="w-full px-2.5 py-2 bg-white border border-gray-200 rounded-xl text-[11px] font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 mb-1">
                    To Date
                  </label>
                  <input
                    type="date"
                    value={toDate}
                    min={fromDate || undefined}
                    onChange={(e) => setToDate(e.target.value)}
                    className="w-full px-2.5 py-2 bg-white border border-gray-200 rounded-xl text-[11px] font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>
              </div>
            )}

            {/* Status / Count */}
            {isRangeInvalid ? (
              <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold">
                &quot;From Date&quot; cannot be later than &quot;To Date&quot;.
              </div>
            ) : (
              <div className="px-3 py-2 rounded-xl bg-blue-50/70 border border-blue-100 flex items-center justify-between text-[11px] font-bold text-blue-800">
                <span className="flex items-center gap-1.5">
                  <FiCheck className="text-emerald-600" />
                  Ready to export
                </span>
                <span>
                  {filteredRecords.length} {itemLabel}
                </span>
              </div>
            )}

            {/* Download CTA */}
            <button
              type="button"
              onClick={handleDownload}
              disabled={isRangeInvalid || filteredRecords.length === 0}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-200 disabled:text-gray-400 text-white text-xs font-extrabold flex items-center justify-center gap-2 transition-all shadow-xs disabled:cursor-not-allowed"
            >
              <FiDownload className="text-sm" />
              <span>
                {filteredRecords.length === 0
                  ? `No ${itemLabel} in selected date`
                  : `Download Excel (${filteredRecords.length})`}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
