/**
 * CardExportMenu - Export dropdown button for dashboard cards
 * 
 * Provides CSV and PDF export buttons for each visual.
 */
import React, { useState, useRef, useEffect } from 'react';

interface Props {
    onExportCSV: () => void;
    onExportPDF: () => void;
    disabled?: boolean;
}

const CardExportMenu: React.FC<Props> = ({ onExportCSV, onExportPDF, disabled = false }) => {
    const [open, setOpen] = useState(false);
    const [exporting, setExporting] = useState<'csv' | 'pdf' | null>(null);
    const ref = useRef<HTMLDivElement>(null);

    // Close on outside click
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const handleCSV = async () => {
        setExporting('csv');
        setOpen(false);
        try {
            await Promise.resolve(onExportCSV());
        } finally {
            setExporting(null);
        }
    };

    const handlePDF = async () => {
        setExporting('pdf');
        setOpen(false);
        try {
            await Promise.resolve(onExportPDF());
        } finally {
            setExporting(null);
        }
    };

    return (
        <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
            <button
                onClick={() => setOpen(o => !o)}
                disabled={disabled || exporting !== null}
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '6px 12px',
                    borderRadius: 8,
                    border: '1px solid #e2e8f0',
                    background: open ? '#f1f5f9' : '#ffffff',
                    cursor: disabled || exporting ? 'not-allowed' : 'pointer',
                    fontSize: 12,
                    fontWeight: 500,
                    color: '#475569',
                    transition: 'all 0.15s',
                    opacity: disabled ? 0.5 : 1,
                }}
                onMouseEnter={e => {
                    if (!disabled && !exporting) {
                        (e.currentTarget as HTMLButtonElement).style.background = '#f8fafc';
                        (e.currentTarget as HTMLButtonElement).style.borderColor = '#cbd5e1';
                    }
                }}
                onMouseLeave={e => {
                    if (!open) {
                        (e.currentTarget as HTMLButtonElement).style.background = '#ffffff';
                        (e.currentTarget as HTMLButtonElement).style.borderColor = '#e2e8f0';
                    }
                }}
                title="Export options"
            >
                {exporting ? (
                    <span style={{ 
                        width: 14, height: 14, 
                        border: '2px solid #6366f1', 
                        borderTopColor: 'transparent',
                        borderRadius: '50%',
                        animation: 'spin 1s linear infinite',
                    }} />
                ) : (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                )}
                <span>Export</span>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="6 9 12 15 18 9" />
                </svg>
            </button>

            {open && (
                <div style={{
                    position: 'absolute',
                    top: '100%',
                    right: 0,
                    zIndex: 100,
                    background: '#ffffff',
                    border: '1px solid #e5e7eb',
                    borderRadius: 10,
                    boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                    marginTop: 4,
                    padding: 4,
                    minWidth: 140,
                }}>
                    <button
                        onClick={handleCSV}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            width: '100%',
                            padding: '10px 14px',
                            border: 'none',
                            background: 'transparent',
                            borderRadius: 8,
                            cursor: 'pointer',
                            fontSize: 13,
                            color: '#334155',
                            fontWeight: 500,
                            textAlign: 'left',
                            transition: 'background 0.15s',
                        }}
                        onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = '#f1f5f9'; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                            <polyline points="14 2 14 8 20 8" />
                            <line x1="16" y1="13" x2="8" y2="13" />
                            <line x1="16" y1="17" x2="8" y2="17" />
                        </svg>
                        <span>Export CSV</span>
                    </button>
                    <button
                        onClick={handlePDF}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            width: '100%',
                            padding: '10px 14px',
                            border: 'none',
                            background: 'transparent',
                            borderRadius: 8,
                            cursor: 'pointer',
                            fontSize: 13,
                            color: '#334155',
                            fontWeight: 500,
                            textAlign: 'left',
                            transition: 'background 0.15s',
                        }}
                        onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = '#f1f5f9'; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                            <polyline points="14 2 14 8 20 8" />
                            <path d="M9 15h6" />
                            <path d="M12 12v6" />
                        </svg>
                        <span>Export PDF</span>
                    </button>
                </div>
            )}

            {/* CSS for spinner animation */}
            <style>{`
                @keyframes spin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
            `}</style>
        </div>
    );
};

export default CardExportMenu;
