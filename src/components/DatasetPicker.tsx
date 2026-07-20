/**
 * DatasetPicker — multi-select control for the text-to-SQL DAG engine.
 *
 * Selecting one or more datasets here (fetched from GET /api/datasets, backed
 * by the mcp/text2sql DATASET_MANIFEST) routes the chat message to the new
 * DAG-based text-to-SQL engine instead of the general planner-executor.
 * Selecting none leaves today's behavior (Confluence/GitHub/misc-MCP
 * auto-detection) completely unchanged — this control is additive, not a
 * hard gate on sending a message.
 */

import React, { useEffect, useRef, useState } from 'react';
import { getDatasets } from '../services/api';
import type { DatasetOption } from '../types';

interface DatasetPickerProps {
    selected: string[];
    onChange: (keys: string[]) => void;
    disabled?: boolean;
}

const DatasetPicker: React.FC<DatasetPickerProps> = ({ selected, onChange, disabled }) => {
    const [datasets, setDatasets] = useState<DatasetOption[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    const [loadError, setLoadError] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        getDatasets()
            .then(setDatasets)
            .catch(() => setLoadError(true));
    }, []);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Fail quietly — general chat (Confluence/GitHub/auto-detected data questions)
    // still works fine even if the dataset catalog can't be reached.
    if (loadError) return null;

    const toggleDataset = (key: string) => {
        onChange(selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key]);
    };

    const triggerLabel =
        selected.length === 0
            ? 'Datasets'
            : selected.length === 1
                ? (datasets.find((d) => d.key === selected[0])?.displayName ?? '1 dataset')
                : `${selected.length} datasets`;

    return (
        <div className="dataset-picker" ref={containerRef}>
            <button
                type="button"
                className={`dataset-picker-trigger ${selected.length > 0 ? 'has-selection' : ''}`}
                onClick={() => setIsOpen((prev) => !prev)}
                disabled={disabled}
                title="Select finance dataset(s) to route this question through the text-to-SQL engine"
            >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <ellipse cx="12" cy="5" rx="9" ry="3" />
                    <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
                    <path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3" />
                </svg>
                <span>{triggerLabel}</span>
            </button>

            {isOpen && (
                <div className="dataset-picker-panel">
                    {datasets.length === 0 ? (
                        <p className="dataset-picker-empty">Loading datasets…</p>
                    ) : (
                        datasets.map((dataset) => (
                            <label key={dataset.key} className="dataset-picker-option">
                                <input
                                    type="checkbox"
                                    checked={selected.includes(dataset.key)}
                                    onChange={() => toggleDataset(dataset.key)}
                                />
                                <span className="dataset-picker-option-text">
                                    <span className="dataset-picker-option-name">{dataset.displayName}</span>
                                    <span className="dataset-picker-option-desc">{dataset.description}</span>
                                </span>
                            </label>
                        ))
                    )}
                    {selected.length > 0 && (
                        <button type="button" className="dataset-picker-clear" onClick={() => onChange([])}>
                            Clear selection
                        </button>
                    )}
                </div>
            )}
        </div>
    );
};

export default DatasetPicker;
