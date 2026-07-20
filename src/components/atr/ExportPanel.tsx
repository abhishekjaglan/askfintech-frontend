/**
 * ExportPanel — Lightweight export component for ARCS visuals.
 * Compact toggle (PNG/PDF) + download all + per-file download icons.
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';

export interface ExportItem {
  id: string;
  label: string;
  exportPNG: () => Promise<void> | void;
  exportPDF: () => Promise<void> | void;
}

interface Props {
  items: ExportItem[];
  disabled?: boolean;
}

type ExportFormat = 'png' | 'pdf';

const ExportPanel: React.FC<Props> = ({ items, disabled = false }) => {
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<ExportFormat>('png');
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [exportingAll, setExportingAll] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClickOutside = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const handleExportSingle = useCallback(async (item: ExportItem) => {
    if (exportingId || exportingAll) return;
    setExportingId(item.id);
    try {
      await Promise.resolve(format === 'png' ? item.exportPNG() : item.exportPDF());
    } finally {
      setExportingId(null);
    }
  }, [format, exportingId, exportingAll]);

  const handleExportAll = useCallback(async () => {
    if (exportingAll || exportingId) return;
    setExportingAll(true);
    try {
      for (const item of items) {
        await Promise.resolve(format === 'png' ? item.exportPNG() : item.exportPDF());
      }
    } finally {
      setExportingAll(false);
    }
  }, [format, items, exportingAll, exportingId]);

  const isExporting = exportingId !== null || exportingAll;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        disabled={disabled || isExporting}
        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-gray-300 text-gray-600 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isExporting ? (
          <span className="w-3 h-3 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
        ) : (
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V3" />
          </svg>
        )}
        Export
      </button>

      {open && (
        <div className="absolute right-0 mt-1 z-50 w-52 rounded-lg border border-gray-200 bg-white shadow-lg overflow-hidden">
          {/* Header row: format toggle + download all */}
          <div className="flex items-center justify-between px-2.5 py-2 border-b border-gray-100 bg-gray-50/60">
            <div className="inline-flex rounded border border-gray-200 bg-white p-px text-[10px]">
              <button
                type="button"
                onClick={() => setFormat('png')}
                className={`px-2 py-0.5 rounded-sm font-medium transition-colors ${
                  format === 'png' ? 'bg-teal-600 text-white' : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                PNG
              </button>
              <button
                type="button"
                onClick={() => setFormat('pdf')}
                className={`px-2 py-0.5 rounded-sm font-medium transition-colors ${
                  format === 'pdf' ? 'bg-teal-600 text-white' : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                PDF
              </button>
            </div>
            <button
              type="button"
              onClick={handleExportAll}
              disabled={isExporting}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {exportingAll ? (
                <span className="w-2.5 h-2.5 border-[1.5px] border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V3" />
                </svg>
              )}
              All
            </button>
          </div>

          {/* Items */}
          <div className="py-0.5">
            {items.map((item) => {
              const isItemExporting = exportingId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleExportSingle(item)}
                  disabled={isExporting}
                  className="w-full flex items-center justify-between px-3 py-1.5 text-[11px] text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition-colors group"
                >
                  <span>{item.label}</span>
                  {isItemExporting ? (
                    <span className="w-3 h-3 border-[1.5px] border-teal-600 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <svg className="w-3 h-3 text-gray-300 group-hover:text-teal-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V3" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default ExportPanel;
