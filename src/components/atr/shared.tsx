/**
 * ATR Dashboard Shared Components
 * Common React components for the ATR analytics dashboard.
 * For utilities and constants, import from './atrUtils'
 */

import React from 'react';

// =============================================================================
// COMPONENTS
// =============================================================================

interface SourceToggleProps {
  source: 'ATR2' | 'ATR4';
  onChange: (source: 'ATR2' | 'ATR4') => void;
  className?: string;
}

/**
 * Source toggle component (ATR2 / ATR4)
 */
export const SourceToggle: React.FC<SourceToggleProps> = ({ source, onChange, className = '' }) => {
  const options: Array<{ value: 'ATR2' | 'ATR4'; label: string }> = [
    { value: 'ATR2', label: 'Reconciliations (ATR2)' },
    { value: 'ATR4', label: 'Reconciling Items (ATR4)' },
  ];

  return (
    <div className={`inline-flex rounded-lg bg-gray-100 p-1 ${className}`}>
      {options.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
            source === opt.value
              ? 'bg-white text-teal-700 shadow-sm'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
};

interface CardWrapperProps {
  title: string;
  children: React.ReactNode;
  loading?: boolean;
  error?: string | null;
  className?: string;
  headerRight?: React.ReactNode;
}

/**
 * Card wrapper component with consistent styling
 */
export const CardWrapper: React.FC<CardWrapperProps> = ({
  title,
  children,
  loading = false,
  error = null,
  className = '',
  headerRight,
}) => {
  return (
    <div className={`bg-white rounded-lg shadow-sm border border-gray-200 ${className}`}>
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <h3 className="text-sm font-semibold text-gray-800">{title}</h3>
        {headerRight}
      </div>
      <div className="p-4">
        {loading ? (
          <div className="flex items-center justify-center h-32">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600" />
          </div>
        ) : error ? (
          <div className="flex items-center justify-center h-32 text-red-500 text-sm">
            {error}
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
};

interface KPITileProps {
  label: string;
  value: string | number;
  subValue?: string;
  changePercent?: number | null;
  className?: string;
}

/**
 * KPI tile component
 */
export const KPITile: React.FC<KPITileProps> = ({
  label,
  value,
  subValue,
  changePercent,
  className = '',
}) => {
  const changeColor = changePercent === null || changePercent === undefined
    ? 'text-gray-400'
    : changePercent > 0
    ? 'text-red-500'
    : changePercent < 0
    ? 'text-green-500'
    : 'text-gray-400';
  
  const changeArrow = changePercent === null || changePercent === undefined
    ? ''
    : changePercent > 0
    ? '↑'
    : changePercent < 0
    ? '↓'
    : '';

  return (
    <div className={`bg-gray-50 rounded-lg p-4 ${className}`}>
      <div className="text-xs text-gray-500 uppercase tracking-wide mb-1">{label}</div>
      <div className="text-2xl font-bold text-gray-900">{value}</div>
      {subValue && <div className="text-sm text-gray-600 mt-1">{subValue}</div>}
      {changePercent !== null && changePercent !== undefined && (
        <div className={`text-xs mt-1 ${changeColor}`}>
          {changeArrow} {Math.abs(changePercent)}% vs prior
        </div>
      )}
    </div>
  );
};

interface TabsProps {
  tabs: Array<{ id: string; label: string }>;
  activeTab: string;
  onChange: (tabId: string) => void;
  className?: string;
}

/**
 * Tab navigation component
 */
export const Tabs: React.FC<TabsProps> = ({ tabs, activeTab, onChange, className = '' }) => {
  return (
    <div className={`border-b border-gray-200 ${className}`}>
      <nav className="flex space-x-8">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={`py-3 px-1 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.id
                ? 'border-teal-600 text-teal-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>
    </div>
  );
};

interface MultiSelectProps {
  label: string;
  options: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
  placeholder?: string;
  className?: string;
  formatOption?: (option: string) => string;
}

/**
 * Multi-select dropdown component with search
 */
export const MultiSelect: React.FC<MultiSelectProps> = ({
  label,
  options,
  selected,
  onChange,
  placeholder = 'All',
  className = '',
  formatOption = (o) => o,
}) => {
  const [isOpen, setIsOpen] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const ref = React.useRef<HTMLDivElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);

  // Close on outside click
  React.useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setIsOpen(false);
        setSearch('');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Auto-focus search when open
  React.useEffect(() => {
    if (isOpen && searchRef.current) searchRef.current.focus();
  }, [isOpen]);

  const handleToggle = (option: string) => {
    if (selected.includes(option)) {
      onChange(selected.filter((s) => s !== option));
    } else {
      onChange([...selected, option]);
    }
  };

  const filteredOptions = search
    ? options.filter(o => o.toLowerCase().includes(search.toLowerCase()))
    : options;

  const displayText = selected.length === 0 ? placeholder : `${selected.length} selected`;

  return (
    <div ref={ref} className={`relative ${className}`}>
      <label className="block text-xs text-gray-500 mb-1">{label}</label>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full px-3 py-2 text-left text-sm bg-white border rounded-md hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500 flex items-center justify-between ${
          selected.length > 0 ? 'border-teal-500 bg-teal-50' : 'border-gray-200'
        }`}
      >
        <span>{displayText}</span>
        <span className="text-gray-400">▼</span>
      </button>
      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-md shadow-lg">
          {/* Search input */}
          <div className="p-2 border-b border-gray-100">
            <input
              ref={searchRef}
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search..."
              className="w-full px-2 py-1.5 text-sm border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-teal-500"
              onKeyDown={e => e.stopPropagation()}
            />
          </div>
          {/* Action buttons */}
          <div className="flex gap-2 px-3 py-1.5 border-b border-gray-100 text-xs">
            <button onClick={() => onChange([...options])} className="text-blue-600 hover:underline font-medium">
              All
            </button>
            {search && filteredOptions.length > 0 && (
              <button 
                onClick={() => {
                  const extra = filteredOptions.filter(o => !selected.includes(o));
                  if (extra.length > 0) onChange([...selected, ...extra]);
                }}
                className="text-cyan-600 hover:underline font-medium"
              >
                +Visible
              </button>
            )}
            <button onClick={() => onChange([])} className="text-red-500 hover:underline font-medium">
              Clear
            </button>
          </div>
          {/* Options list */}
          <div className="max-h-60 overflow-auto">
            {filteredOptions.map((option) => (
              <label
                key={option}
                className={`flex items-center px-3 py-2 cursor-pointer text-sm ${
                  selected.includes(option) ? 'bg-teal-50' : 'hover:bg-gray-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={selected.includes(option)}
                  onChange={() => handleToggle(option)}
                  className="mr-2 accent-teal-600"
                />
                <span className={selected.includes(option) ? 'font-medium' : ''}>{formatOption(option)}</span>
              </label>
            ))}
            {filteredOptions.length === 0 && (
              <div className="px-3 py-4 text-gray-400 text-sm text-center italic">
                {search ? `No results for "${search}"` : 'No options'}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
