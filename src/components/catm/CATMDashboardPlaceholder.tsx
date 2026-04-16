/**
 * CATM Dashboard Placeholder
 * Shown when CATM dataset is selected in the MJE dashboard toggle.
 * This is a placeholder - the full implementation will mirror the NCR MJE dashboard
 * but with CATM-specific data and visualizations.
 */

import React from 'react';

interface CATMDashboardPlaceholderProps {
    onSwitchToNCR?: () => void;
}

const CATMDashboardPlaceholder: React.FC<CATMDashboardPlaceholderProps> = ({ onSwitchToNCR }) => {
    return (
        <div className="p-8">
            <div className="max-w-4xl mx-auto">
                {/* Header */}
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-16 h-16 bg-emerald-100 rounded-full mb-4">
                        <svg className="w-8 h-8 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                        </svg>
                    </div>
                    <h2 className="text-2xl font-bold text-gray-900 mb-2">CATM MJE Dashboard</h2>
                    <p className="text-gray-600">Oracle ERP Manual Journal Entry Analysis</p>
                </div>

                {/* Info Card */}
                <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
                    <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                        <span className="w-2 h-2 bg-emerald-500 rounded-full"></span>
                        Data Source: CATM Oracle ERP
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                        <div className="bg-gray-50 p-4 rounded-lg">
                            <p className="font-medium text-gray-700 mb-2">Key Differences from NCR:</p>
                            <ul className="space-y-1 text-gray-600">
                                <li>• Uses Oracle Segment codes (SEGMENT1-10)</li>
                                <li>• Amounts in ledger currency (AUD, etc.)</li>
                                <li>• Different account type classifications</li>
                                <li>• Creator email-based user tracking</li>
                            </ul>
                        </div>
                        <div className="bg-gray-50 p-4 rounded-lg">
                            <p className="font-medium text-gray-700 mb-2">Available Metrics:</p>
                            <ul className="space-y-1 text-gray-600">
                                <li>• Accounted Debit/Credit totals</li>
                                <li>• Journal Source breakdown</li>
                                <li>• Segment-based analysis</li>
                                <li>• User activity by email</li>
                            </ul>
                        </div>
                    </div>
                </div>

                {/* Coming Soon Notice */}
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 text-center">
                    <div className="flex items-center justify-center gap-2 text-amber-700 mb-2">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        <span className="font-semibold">Dashboard Under Development</span>
                    </div>
                    <p className="text-amber-600 text-sm mb-4">
                        The CATM-specific visualizations are currently being built. 
                        Data loading infrastructure is ready.
                    </p>
                    {onSwitchToNCR && (
                        <button
                            onClick={onSwitchToNCR}
                            className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition-colors text-sm font-medium"
                        >
                            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                            </svg>
                            Switch to NCR Dashboard
                        </button>
                    )}
                </div>

                {/* Data Status */}
                <div className="mt-6 text-center text-sm text-gray-500">
                    <p>Load CATM data using: <code className="bg-gray-100 px-2 py-1 rounded">npm run catm:load-local</code></p>
                </div>
            </div>
        </div>
    );
};

export default CATMDashboardPlaceholder;
