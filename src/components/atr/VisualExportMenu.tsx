import React, { useEffect, useRef, useState } from 'react';

export interface ExportOption {
  id: string;
  label: string;
  onClick: () => Promise<void> | void;
  disabled?: boolean;
}

interface Props {
  options: ExportOption[];
  disabled?: boolean;
}

const VisualExportMenu: React.FC<Props> = ({ options, disabled = false }) => {
  const [open, setOpen] = useState(false);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocMouseDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, []);

  const handleExport = async (option: ExportOption) => {
    if (option.disabled || exportingId !== null) return;
    setOpen(false);
    setExportingId(option.id);
    try {
      await Promise.resolve(option.onClick());
    } finally {
      setExportingId(null);
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        disabled={disabled || exportingId !== null}
        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border border-gray-300 text-gray-600 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {exportingId ? (
          <span className="w-3 h-3 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
        ) : (
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 16V4m0 12l-4-4m4 4l4-4M4 20h16" />
          </svg>
        )}
        Export
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute right-0 mt-1 z-40 min-w-[180px] rounded-lg border border-gray-200 bg-white shadow-lg py-1">
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              disabled={option.disabled || exportingId !== null}
              onClick={() => handleExport(option)}
              className="w-full text-left px-3 py-2 text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default VisualExportMenu;
