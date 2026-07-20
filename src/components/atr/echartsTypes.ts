/**
 * ECharts type helpers
 * ECharts doesn't provide proper TypeScript types for formatter callbacks.
 * These types are used to avoid @typescript-eslint/no-explicit-any errors.
 */

// Generic tooltip formatter param
export interface EChartsTooltipParam {
  axisValueLabel?: string;
  name?: string;
  value: number | string;
  seriesName?: string;
  marker?: string;
  componentType?: string;
  componentSubType?: string;
  seriesIndex?: number;
  dataIndex?: number;
  data?: unknown;
  color?: string;
}

// Generic label formatter param
export interface EChartsLabelParam {
  value: number | string;
  name?: string;
  seriesName?: string;
  dataIndex?: number;
}

// Generic color function param
export interface EChartsColorParam {
  value: number | string;
  dataIndex?: number;
  name?: string;
}
