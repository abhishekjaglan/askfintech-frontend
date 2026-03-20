/**
 * Pct Closed Matrix Card
 * Shows % reconciliations closed as a matrix of Region × Organizational Unit
 */

import React, { useEffect, useState, useMemo } from 'react';
import { CardWrapper } from './shared';
import { fetchPctClosed } from '../../services/atrAnalyticsApi';
import type { ATRFilters, PctClosedRow } from '../../services/atrAnalyticsApi';

interface Props {
  filters: ATRFilters;
}

const PctClosedMatrixCard: React.FC<Props> = ({ filters }) => {
  const [data, setData] = useState<PctClosedRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchPctClosed(filters);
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
    if (!data.length) return { 
      regions: [], 
      orgUnits: [], 
      matrix: {} as Record<string, Record<string, { pct: number; total: number; closed: number }>>,
      totals: { 
        byRegion: {} as Record<string, { total: number; closed: number }>,
        byOrgUnit: {} as Record<string, { total: number; closed: number }>,
        grand: { total: 0, closed: 0 }
      }
    };

    const regionSet = new Set<string>();
    const orgUnitSet = new Set<string>();
    const mat: Record<string, Record<string, { pct: number; total: number; closed: number }>> = {};
    const byRegion: Record<string, { total: number; closed: number }> = {};
    const byOrgUnit: Record<string, { total: number; closed: number }> = {};
    let grandTotal = 0;
    let grandClosed = 0;

    data.forEach((row) => {
      const region = row.region || 'Unknown';
      const orgUnit = row.organizational_unit || 'Unknown';
      const pct = Number(row.pct_closed) || 0;
      const total = Number(row.total_count) || 0;
      const closed = Number(row.closed_count) || 0;

      regionSet.add(region);
      orgUnitSet.add(orgUnit);

      if (!mat[region]) mat[region] = {};
      mat[region][orgUnit] = { pct, total, closed };

      if (!byRegion[region]) byRegion[region] = { total: 0, closed: 0 };
      byRegion[region].total += total;
      byRegion[region].closed += closed;

      if (!byOrgUnit[orgUnit]) byOrgUnit[orgUnit] = { total: 0, closed: 0 };
      byOrgUnit[orgUnit].total += total;
      byOrgUnit[orgUnit].closed += closed;

      grandTotal += total;
      grandClosed += closed;
    });

    const regions = [...regionSet].sort();
    const orgUnits = [...orgUnitSet].sort();

    return { 
      regions, 
      orgUnits, 
      matrix: mat, 
      totals: { byRegion, byOrgUnit, grand: { total: grandTotal, closed: grandClosed } } 
    };
  }, [data]);

  const getPctColor = (pct: number): string => {
    if (pct >= 95) return 'bg-green-100 text-green-800';
    if (pct >= 90) return 'bg-green-50 text-green-700';
    if (pct >= 80) return 'bg-yellow-50 text-yellow-800';
    if (pct >= 70) return 'bg-orange-50 text-orange-800';
    return 'bg-red-50 text-red-800';
  };

  const calcPct = (closed: number, total: number): number => {
    if (total === 0) return 0;
    return (closed / total) * 100;
  };

  return (
    <CardWrapper title="% of Reconciliations Closed" loading={loading} error={error}>
      {data.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="bg-gray-50">
                <th className="px-3 py-2 text-left font-semibold text-gray-600 border-b">REGION</th>
                {orgUnits.map((ou) => (
                  <th key={ou} className="px-3 py-2 text-center font-semibold text-gray-600 border-b whitespace-nowrap">
                    {ou}
                  </th>
                ))}
                <th className="px-3 py-2 text-center font-semibold text-gray-900 border-b bg-gray-100">Total</th>
              </tr>
            </thead>
            <tbody>
              {regions.map((region) => (
                <tr key={region} className="hover:bg-gray-50">
                  <td className="px-3 py-2 font-medium text-gray-800 border-b">{region}</td>
                  {orgUnits.map((ou) => {
                    const cell = matrix[region]?.[ou];
                    if (!cell || cell.total === 0) {
                      return (
                        <td key={ou} className="px-3 py-2 text-center text-gray-400 border-b">
                          -
                        </td>
                      );
                    }
                    return (
                      <td key={ou} className={`px-3 py-2 text-center border-b font-mono ${getPctColor(cell.pct)}`}>
                        {cell.pct.toFixed(2)}%
                      </td>
                    );
                  })}
                  <td className={`px-3 py-2 text-center font-semibold border-b font-mono ${getPctColor(calcPct(totals.byRegion[region]?.closed || 0, totals.byRegion[region]?.total || 0))}`}>
                    {calcPct(totals.byRegion[region]?.closed || 0, totals.byRegion[region]?.total || 0).toFixed(2)}%
                  </td>
                </tr>
              ))}
              <tr className="bg-gray-100 font-semibold">
                <td className="px-3 py-2 text-gray-900">Total</td>
                {orgUnits.map((ou) => {
                  const pct = calcPct(totals.byOrgUnit[ou]?.closed || 0, totals.byOrgUnit[ou]?.total || 0);
                  return (
                    <td key={ou} className={`px-3 py-2 text-center font-mono ${getPctColor(pct)}`}>
                      {pct.toFixed(2)}%
                    </td>
                  );
                })}
                <td className={`px-3 py-2 text-center font-mono bg-gray-200 ${getPctColor(calcPct(totals.grand.closed, totals.grand.total))}`}>
                  {calcPct(totals.grand.closed, totals.grand.total).toFixed(2)}%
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

export default PctClosedMatrixCard;
