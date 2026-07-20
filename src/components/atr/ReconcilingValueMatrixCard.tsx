/**
 * Reconciling Value Matrix Card
 * Shows reconciling items value as a matrix of Region × Organizational Unit
 */

import React, { useEffect, useState, useMemo } from 'react';
import { CardWrapper } from './shared';
import { formatCurrency } from './atrUtils';
import { fetchReconcilingValue } from '../../services/atrAnalyticsApi';
import type { ATRFilters, ReconcilingValueRow } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

const ReconcilingValueMatrixCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<ReconcilingValueRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchReconcilingValue(filters);
        if (!cancelled) setData(result);
      } catch (err: unknown) {
        if (!cancelled) setError((err as Error)?.message || 'Failed to load data');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadData();
    return () => { cancelled = true; };
  }, [filters]);

  const { regions, orgUnits, matrix, totals } = useMemo(() => {
    if (!data.length) return { regions: [], orgUnits: [], matrix: {} as Record<string, Record<string, number>>, totals: { byRegion: {} as Record<string, number>, byOrgUnit: {} as Record<string, number>, grand: 0 } };

    const regionSet = new Set<string>();
    const orgUnitSet = new Set<string>();
    const mat: Record<string, Record<string, number>> = {};
    const byRegion: Record<string, number> = {};
    const byOrgUnit: Record<string, number> = {};
    let grand = 0;

    data.forEach((row) => {
      const region = row.region || 'Unknown';
      const orgUnit = row.organizational_unit || 'Unknown';
      const value = Number(row.abs_value) || 0;

      regionSet.add(region);
      orgUnitSet.add(orgUnit);

      if (!mat[region]) mat[region] = {};
      mat[region][orgUnit] = value;

      byRegion[region] = (byRegion[region] || 0) + value;
      byOrgUnit[orgUnit] = (byOrgUnit[orgUnit] || 0) + value;
      grand += value;
    });

    const regions = [...regionSet].sort();
    const orgUnits = [...orgUnitSet].sort((a, b) => (byOrgUnit[b] || 0) - (byOrgUnit[a] || 0));

    return { regions, orgUnits, matrix: mat, totals: { byRegion, byOrgUnit, grand } };
  }, [data]);

  return (
    <CardWrapper title="Reconciling Items Value (Abs)" loading={loading} error={error}>
      {data.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="bg-gray-50">
                <th className="px-3 py-2 text-left font-semibold text-gray-600 border-b">REGION</th>
                {orgUnits.map((ou) => (
                  <th key={ou} className="px-3 py-2 text-right font-semibold text-gray-600 border-b whitespace-nowrap">
                    {ou}
                  </th>
                ))}
                <th className="px-3 py-2 text-right font-semibold text-gray-900 border-b bg-gray-100">Total</th>
              </tr>
            </thead>
            <tbody>
              {regions.map((region) => (
                <tr key={region} className="hover:bg-gray-50">
                  <td className="px-3 py-2 font-medium text-gray-800 border-b">{region}</td>
                  {orgUnits.map((ou) => {
                    const value = matrix[region]?.[ou] || 0;
                    return (
                      <td key={ou} className="px-3 py-2 text-right text-gray-600 border-b font-mono">
                        {value > 0 ? formatCurrency(value) : '-'}
                      </td>
                    );
                  })}
                  <td className="px-3 py-2 text-right font-semibold text-gray-900 border-b bg-gray-50 font-mono">
                    {formatCurrency(totals.byRegion[region] || 0)}
                  </td>
                </tr>
              ))}
              <tr className="bg-gray-100 font-semibold">
                <td className="px-3 py-2 text-gray-900">Total</td>
                {orgUnits.map((ou) => (
                  <td key={ou} className="px-3 py-2 text-right text-gray-900 font-mono">
                    {formatCurrency(totals.byOrgUnit[ou] || 0)}
                  </td>
                ))}
                <td className="px-3 py-2 text-right text-gray-900 bg-gray-200 font-mono">
                  {formatCurrency(totals.grand)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      ) : (
        <div className="text-center text-gray-500 py-8">No data available</div>
      )}
    </CardWrapper>
  );
};

export default ReconcilingValueMatrixCard;
